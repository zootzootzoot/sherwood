// Two fighters built from code: bodies, poses, cloth and weapon trails.
// Poses are written as places for hands, feet and hips; arms and legs are solved to reach them.
(function () {
  const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z);
  const STEEL = [.33, .36, .385], DARK = [.13, .14, .155], GOLD = [.72, .47, .16], BLUE = [.03, .085, .24], LEATHER = [.085, .048, .03], CLOTH = [.075, .065, .06],
    CRIM = [.155, .016, .02], BLACK = [.034, .03, .036], BONE = [.42, .385, .285], SKIN = [.2, .235, .19], EDGE = [.75, .8, .83], VENOM = [.2, .55, .22];

  // Surface kinds, each a layer of one small texture array: 0 metal, 1 mail, 2 cloth, 3 leather
  const KIND = new Map([[STEEL, 0], [GOLD, 0], [EDGE, 0], [VENOM, 0], [DARK, 0], [BONE, 0], [SKIN, 3], [LEATHER, 3], [CLOTH, 2], [BLUE, 2], [CRIM, 2], [BLACK, 2]]);
  const MAIL = [.15, .16, .175]; KIND.set(MAIL, 1);
  const detail = (() => {
    const N = 256, D = new Uint8Array(N * N * 4 * 4), fr = x => x - Math.floor(x); let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const cells = Array.from({ length: 144 }, () => [rnd(), rnd()]), scr = Array.from({ length: 26 }, () => [rnd(), rnd(), rnd() * 3.14, .05 + rnd() * .2, .3 + rnd()]);
    const lat = Array.from({ length: 64 }, rnd), soft = (u, v) => { const x = u * 8, y = v * 8, i = x | 0, j = y | 0, f = (x - i) ** 2 * (3 - 2 * (x - i)), g = (y - j) ** 2 * (3 - 2 * (y - j)), q = (a, b) => lat[(b % 8) * 8 + a % 8]; return (q(i, j) * (1 - f) + q(i + 1, j) * f) * (1 - g) + (q(i, j + 1) * (1 - f) + q(i + 1, j + 1) * f) * g; };
    const H = [
      (u, v) => { let h = soft(u, v) * .55; for (const [x, y, a, l, w] of scr) { let dx = fr(u - x + .5) - .5, dy = fr(v - y + .5) - .5; const s = dx * Math.cos(a) + dy * Math.sin(a), t = Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)); if (Math.abs(s) < l && t < .006) h -= .16 * w * (1 - t / .006) * (1 - Math.abs(s) / l); } return h; },
      (u, v) => { let h = 0; for (let o = 0; o < 2; o++) { const y = v * 8 + o * .5, x = u * 8 + (o ? .5 : 0), r = Math.hypot(fr(x) - .5, (fr(y) - .5) * 1.15); h = Math.max(h, 1 - Math.min(1, Math.abs(r - .36) / .15) + (o ? .12 * (fr(x) - .5) : 0)); } return h; },
      (u, v) => { const x = u * 24, y = v * 24, o = ((x | 0) + (y | 0)) % 2; return .55 * (o ? Math.sin(Math.PI * fr(x)) : Math.sin(Math.PI * fr(y))) + .5 * soft(u, v); },
      (u, v) => { const x = u * 12, y = v * 12, i = x | 0, j = y | 0; let a = 9, b = 9; for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) { const c = cells[((j + q + 12) % 12) * 12 + (i + p + 12) % 12], d = Math.hypot(i + p + c[0] - x, j + q + c[1] - y); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return Math.min(1, (b - a) * 2.2) * .7 + .4 * soft(u, v); },
    ], K = [900, 420, 260, 330];
    H.forEach((f, l) => { const h = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] = f(x / N, y / N);
      const q = (x, y) => h[((y + N) % N) * N + (x + N) % N], c = v => Math.max(0, Math.min(255, v));
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const p = (l * N * N + y * N + x) * 4; D[p] = c(128 + (q(x - 1, y) - q(x + 1, y)) * K[l]); D[p + 1] = c(128 + (q(x, y - 1) - q(x, y + 1)) * K[l]); D[p + 2] = c(q(x, y) * 255); D[p + 3] = 255; } });
    const t = new T.DataArrayTexture(D, N, N, 4); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return { value: t };
  })();

  class Kit { // gathers shapes into one mesh with colour, metal, surface kind and texture place per vertex
    constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.t = []; this.k = []; }
    add(g, col, metal = 0, pos = [0, 0, 0], rot = [0, 0, 0], sc = [1, 1, 1]) {
      g.computeBoundingBox(); const bb = g.boundingBox.getSize(V()), round = /Lathe|Sphere|Torus|Cone|Cylinder/.test(g.type), flat = /Extrude|Shape/.test(g.type);
      const S3 = sc.length ? sc : [sc, sc, sc], dx = bb.x * S3[0], dy = bb.y * S3[1], dz = bb.z * S3[2], torus = g.type === 'TorusGeometry';
      const su = flat ? 1 : round ? 1.57 * (dx + (torus ? dy : dz)) : Math.max(dx, dz), sv = flat ? 1 : torus ? .06 : Math.max(dy, .02) * (g.type === 'SphereGeometry' ? 1.57 : 1), kind = KIND.has(col) ? KIND.get(col) : metal > .5 ? 0 : 3;
      g = g.index ? g.toNonIndexed() : g;
      const M = new T.Matrix4().compose(V(...pos), new T.Quaternion().setFromEuler(new T.Euler(...rot)), V(...S3));
      const N = new T.Matrix3().getNormalMatrix(M), v = V(), P = g.attributes.position, Q = g.attributes.normal, U = g.attributes.uv;
      const flip = M.determinant() < 0 ? [0, 2, 1] : [0, 1, 2];
      for (let i = 0; i < P.count; i += 3) for (const k of flip) {
        v.fromBufferAttribute(P, i + k); if (U) this.t.push(U.getX(i + k) * su, U.getY(i + k) * sv); else this.t.push(v.x, v.y);
        v.applyMatrix4(M); this.p.push(v.x, v.y, v.z);
        v.fromBufferAttribute(Q, i + k).applyMatrix3(N).normalize(); this.n.push(v.x, v.y, v.z);
        const s = .58 + .42 * Math.min(1, v.y * .75 + .7); this.c.push(col[0] * s, col[1] * s, col[2] * s); this.m.push(metal); this.k.push(kind); }
      return this;
    }
    // Hanging cloth: a tube with folds that deepen towards a torn hem
    drape(col, pts, folds, depth, torn, pos, rot, sc, a0 = 0, a1 = 6.2832) {
      const g = new T.LatheGeometry(pts.map(q => new T.Vector2(q[0], q[1])), 64, a0, a1), p = g.attributes.position, y0 = pts[0][1], y1 = pts[pts.length - 1][1];
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i), a = Math.atan2(x, z), u = (y - y0) / (y1 - y0), w = 1 + depth * u * (Math.sin(a * folds) + .5 * Math.sin(a * (folds * 2 + 1) + 1)), t = torn * u * u * u * (Math.sin(a * 7 + 2) * Math.sin(a * 13) + .4 * Math.sin(a * 23)); p.setXYZ(i, x * w, y + t, z * w); }
      g.computeVertexNormals(); return this.add(g, col, 0, pos, rot, sc); }
    strap(col, r, t, pos, rot, sc) { return this.add(new T.TorusGeometry(r, t, 8, 48), col, .1, pos, rot, sc); }
    rivets(col, n, f) { for (let i = 0; i < n; i++) { const q = f(i / (n - 1)); this.add(new T.SphereGeometry(.0085, 7, 5), col, 1, q); } return this; }
    ell(col, m, pos, r, rot) { return this.add(new T.SphereGeometry(1, 22, 14), col, m, pos, rot, r); }
    lathe(col, m, pts, pos, rot, sc, seg = 36, a0 = 0, a1 = 6.2832) { return this.add(new T.LatheGeometry(pts.map(q => new T.Vector2(q[0], q[1])), seg, a0, a1), col, m, pos, rot, sc); }
    ring(col, m, r, t, pos, rot, sc) { return this.add(new T.TorusGeometry(r, t, 8, 44), col, m, pos, rot || [Math.PI / 2, 0, 0], sc); }
    box(col, m, s, pos, rot) { return this.add(new T.BoxGeometry(...s), col, m, pos, rot); }
    cone(col, m, r, h, pos, rot, sc) { return this.add(new T.ConeGeometry(r, h, 10), col, m, pos, rot, sc); }
    blade(col, m, w, l, th, curve, pos, rot) { // diamond section along +y
      const n = 9, a = [], f = i => { const u = i / n, ww = w * (u < .75 ? 1 - u * .22 : (1 - u) / .25 * .835); return [ww, u * l, curve * u * u]; };
      for (let i = 0; i < n; i++) { const [w0, y0, c0] = f(i), [w1, y1, c1] = f(i + 1);
        const A = [[c0 - w0, y0, 0], [c0, y0, th * (1 - i / n * .6)], [c0 + w0, y0, 0], [c0, y0, -th * (1 - i / n * .6)]], B = [[c1 - w1, y1, 0], [c1, y1, th * (1 - (i + 1) / n * .6)], [c1 + w1, y1, 0], [c1, y1, -th * (1 - (i + 1) / n * .6)]];
        for (let k = 0; k < 4; k++) { const q = (k + 1) % 4; a.push(...A[q], ...A[k], ...B[k], ...A[q], ...B[k], ...B[q]); } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(a, 3)); g.computeVertexNormals(); return this.add(g, col, m, pos, rot); }
    mesh(mat) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('aM', new T.Float32BufferAttribute(this.m, 1)); g.setAttribute('aK', new T.Float32BufferAttribute(this.k, 1)); g.setAttribute('aT', new T.Float32BufferAttribute(this.t, 2)); const o = new T.Mesh(g, mat); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; return o; }
  }

  // Both the equipped mesh and the underlying skin use the deformed position.
  function actorSurface(shader) {
    shader.vertexShader = 'uniform float uFloor; varying float vHeightAGL;\n' +
      shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        vHeightAGL=(modelMatrix*vec4(transformed,1.)).y-uFloor;`);
    shader.fragmentShader = 'varying float vHeightAGL;\n' +
      shader.fragmentShader.replace('void main() {', `
        vec3 actorKey(vec3 fill){
          #if NUM_DIR_LIGHTS > 0 && defined(USE_FOG)
            return normalize(mix(normalize(fill),directionalLights[0].direction,.32));
          #else
            return normalize(fill);
          #endif
        }
        void main() {`).replace('#include <opaque_fragment>', `
          float underside=max(0.,-inverseTransformDirection(normal,viewMatrix).y);
          float actorAccess=1.-(.13+.22*underside)*(1.-smoothstep(.015,.34,vHeightAGL));
          #ifdef USE_FOG
            outgoingLight*=actorAccess;
            #ifdef FOG_EXP2
              float haze=(1.-smoothstep(.015,.54,vHeightAGL))*smoothstep(.004,.038,fogDensity);
              outgoingLight=mix(outgoingLight,fogColor,.32*haze);
            #endif
          #endif
          #include <opaque_fragment>`);
  }

  function material(rim) {
    const u = { uFloor:{value:0}, uNight:{value:0}, uBlink:{value:0}, uLid:{value:new T.Vector3()}, uPaint:{value:1}, uF: { value: new T.Vector3() }, uR: { value: new T.Vector3(...rim) }, uD: { value: 0 }, uE: { value: new T.Vector3(.42, .07, .5) }, uT: { value: new T.Vector3() } };
    const m = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, envMapIntensity: 1.15 });
    m.onBeforeCompile = s => { Object.assign(s.uniforms, u, { uN: World.noiseTex, uDt: detail });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aM,aK;attribute vec2 aT;varying float vM,vHeld;varying vec3 vO,vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=aM;vO=position;vHeld=floor(aK/10.);vT=vec3(aT,aK-10.*vHeld);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision mediump sampler2DArray;uniform sampler2DArray uDt;varying float vM,vHeld;varying vec3 vO,vT;uniform vec3 uF,uR,uE,uT;uniform float uD,uPaint,uBlink,uNight;uniform vec3 uLid;' + World.NOISE)
        .replace('#include <color_fragment>', `#include <color_fragment>
        if(uT.x+uT.y+uT.z>0.&&vT.z>1.5&&vT.z<2.5){float hi=max(vColor.r,max(vColor.g,vColor.b)),lo=min(vColor.r,min(vColor.g,vColor.b));if(hi-lo>hi*.6)diffuseColor.rgb=uT*hi;}
        float dz=1.;if(uD>.001){dz=fbm(vO.xy*7.+vO.zx*5.)*1.05;if(dz<uD*1.25-.05)discard;}
        vec2 tu=vT.xy*(vT.z<.5?3.2:vT.z<1.5?6.:vT.z<2.5?6.:5.);vec4 dt=vT.z>3.5?vec4(.5,.5,.76,1.):texture(uDt,vec3(tu,floor(vT.z+.5)));float g0=fbm(vO.xy*4.+vO.z*3.);
        float isMail=step(.5,vT.z)*step(vT.z,1.5);
        float portrait=step(3.5,vT.z)*step(vT.z,7.5);
        float paint=clamp(uPaint,0.,1.);
        vec3 raw=diffuseColor.rgb;
        diffuseColor.rgb*=mix(.5+.9*g0,.42+1.15*g0,vM)*mix(1.,.56+.72*dt.b,isMail)*mix(1.,.62+.5*dt.b,step(1.5,vT.z));
        // Brush marks in local bind space stay fixed to each moving part.
        vec2 grainUV=vec2(13.*vO.x+7.*vO.z,37.*vO.y-16.*vO.x);
        float stroke=fbm(grainUV+g0*1.4)-.48;
        float grain=1.+stroke*mix(.43,.19,portrait);
        vec3 base=mix(diffuseColor.rgb,raw,portrait*.82)*grain;
        if(vT.z>4.5&&vT.z<5.5){
          float strand=fbm(vec2(vT.x*132.+.73*sin(vT.y*14.),vT.y*4.));
          base*=.69+.65*strand;
        }
        if(vT.z>7.5&&vT.z<8.5){
          vec2 thread=vT.xy*vec2(580.,1280.);
          float weave=sin(thread.x+1.4*sin(thread.y))*.13+sin(thread.y*1.23)*.11;
          float fuzz=fbm(thread*.68)-.5;
          base*=1.+(weave+fuzz*.76)*(1.-smoothstep(1.,4.,length(fwidth(thread))));
        }
        base*=mix(vec3(.78,.81,1.09),vec3(1.13,1.04,.94),smoothstep(-.31,.32,vO.y));
        // Bind-space pigment only. Differentiating a filtered colour to
        // perturb normals made fine engraving sparkle as the camera moved.
        float metal=step(.5,vM);
        float fabric=max(1.-step(.04,vM),step(7.5,vT.z)+step(1.5,vT.z)*step(vT.z,2.5));
        float tile=metal>.5?5.:mix(6.,7.,fabric);
        vec2 motif=vec2(vO.x+.16*vO.z,vO.y)*1.48;
        float strength=mix(.99,.92,metal)*(1.-.84*isMail);
        float goldTrim=smoothstep(.4,.66,raw.g/max(.01,raw.r))*step(raw.b*1.6+.015,raw.r)*metal;
        float blade=0.;
        float family=floor(vHeld+.5);
        if(family==2.){
          motif=vO.xy*1.86;
          strength=1.34;
        }else if(family>.5){
          tile=metal>.5?8.:6.;
          motif=vec2(vO.x+.47*vO.z,vO.y)*vec2(3.4,1.45);
          strength=.44;
          if(family==5.){
            blade=metal;
            strength=mix(.59,2.05,metal);
          }else if(family==3.||family==4.){
            blade=metal*smoothstep(.115,.16,vO.y);
            strength=mix(.38,family==3.? .37 : .78,blade);
          }
        }
        strength*=1.-.65*goldTrim;
        vec3 stamp=swatch(tile,motif+.5);
        float tone=dot(stamp,vec3(.32,.53,.15));
        float fade=1.-smoothstep(.025,.14,max(length(dFdx(motif)),length(dFdy(motif))));
        float coverage=forgeReady*paint*(1.-portrait)*fade*step(max(raw.r,max(raw.g,raw.b)),1.01);
        float mid=tile==7.? .31 : tile==6.? .39 : .51;
        base*=1.+clamp((tone-mid)*strength,-.56,.84)*coverage;
        // Run the timber along long nonmetal shafts, leaving wraps intact.
        if(family>.5&&family!=2.&&metal<.5&&abs(vO.y)>.12&&vM<.16&&max(raw.r,max(raw.g,raw.b))<1.){
          vec2 grain=vec2((vO.x+.6*vO.z)*3.1,vO.y*.74);
          vec3 wood=texture2D(shaftWood,grain).rgb;
          base*=mix(1.,clamp(wood.r*wood.r*3.35,.48,1.64),paint*woodReady*.76);
        }
        diffuseColor.rgb=mix(diffuseColor.rgb,base,paint);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.88,clamp(.25+.39*g0-.1*(dt.b-.4),.23,.66),vM);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vM*mix(.53,.86,blade);roughnessFactor=max(roughnessFactor,mix(.68,.4,blade));')
        .replace('#include <normal_fragment_maps>', `{vec3 sx=dFdx(vViewPosition),sy=dFdy(vViewPosition);vec2 t0=dFdx(tu),t1=dFdy(tu);vec3 p1=cross(sy,normal),p0=cross(normal,sx);vec3 tt=p1*t0.x+p0*t1.x,bb=p1*t0.y+p0*t1.y;float dd=max(dot(tt,tt),dot(bb,bb));
        if(dd>0.){vec2 dn=(dt.rg*2.-1.)*mix(.55,mix(.32,.95,isMail),vM);float k=inversesqrt(dd)*(gl_FrontFacing?-1.:1.);normal=normalize(normal+(tt*dn.x+bb*dn.y)*k*mix(.48,.17,blade));}}`)
        .replace('#include <opaque_fragment>', `float fr=pow(1.-clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.),3.);
        vec3 wn=inverseTransformDirection(normal,viewMatrix);float lum=smoothstep(.004,.03,dot(vColor,vec3(.33)));
        // Warm planes, violet half-tones, narrow glints on the bevels.
        float facing=dot(normal,actorKey(vec3(-.45,.66,.64)))+.11*stroke;
        // Use the key's visibility to join the fringe, cheek and collar shadows.
        float visibility=1.;
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          DirectionalLightShadow key=directionalLightShadows[0];
          visibility=getShadow(directionalShadowMap[0],key.shadowMapSize,key.shadowBias,key.shadowRadius,vDirectionalShadowCoord[0]);
        #endif
        facing-=.59*(1.-visibility);
        float penumbra=.043+.067*portrait+.44*fwidth(facing);
        float band=.27*smoothstep(-.29,-.29+penumbra,facing)+.58*smoothstep(.22,.22+penumbra,facing)+.15*smoothstep(.78,.78+penumbra,facing);
        vec3 wash=mix(vec3(.135,.072,.32),vec3(1.56,1.16,.82),band);
        vec3 gouache=base*wash+vec3(1.,.78,.53)*vM*mix(.075,.34,blade)*smoothstep(.94,1.,dot(normal,normalize(vec3(-.38,.41,.83))));
        // Keep the directional sky and ground fill from the active world
        // as the painted plane turns away from the key.
        vec3 bounce=reflectedLight.indirectDiffuse;
        vec3 lit=mix(outgoingLight,gouache,mix(.79,.77,portrait));
        lit+=bounce*mix(vec3(.30,.15,.085),vec3(.09,.17,.24),wn.y*.5+.5)*(1.-band);
        if(vT.z>7.5)lit+=.19*base*smoothstep(.35,.9,fr);
        // Reserve the moving reflection for cutting surfaces.
        vec3 reflection=reflect(-normalize(vViewPosition),normal);
        float stripe=abs(dot(reflection,normalize(vec3(.32,.92,.24)))-.39);
        float shine=1.-smoothstep(.015,.095+min(fwidth(stripe),.12),stripe);
        lit+=vec3(.56,.69,.87)*shine*blade*coverage*.18*visibility;
        lit*=1.-.44*smoothstep(.32,.97,fr);
        // Amber edge from the travelling lantern, cool moon on the other side.
        float rimMask=smoothstep(.06,.57,fr)*smoothstep(-.44,.28,normal.y);
        vec3 edgeLight=mix(vec3(.12,.36,.64),vec3(.93,.43,.12),smoothstep(-.45,.28,normal.x));
        lit+=uNight*(edgeLight*rimMask*.65+base*vec3(.14,.16,.25));
        outgoingLight=mix(outgoingLight,mix(lit,gouache,clamp(uPaint-1.,0.,1.)),paint);
        if(vT.z>5.5&&vT.z<7.5){
          vec2 p=vec2(vT.x,(vT.y-.55)*1.86);
          float r=length(p),a=atan(p.y,p.x);
          float strand=.09*sin(19.*a+4.*r)+.08*sin(33.*a-7.*r);
          vec3 iris=raw*(1.16+strand-.74*p.y);
          vec3 line=vec3(.018,.009,.019);
          vec3 sclera=vT.z>6.5?raw*2.:vec3(.72,.64,.54);
          vec3 gaze=mix(line,iris,smoothstep(.42,.52,r)*(1.-smoothstep(.69,.81,r)));
          gaze=mix(gaze,sclera,smoothstep(.86,.94,r));
          gaze*=1.-.73*smoothstep(.53,1.,vT.y);
          gaze+=vec3(1.8)*(1.-smoothstep(.11,.22,distance(p,vec2(-.24,.28))));
          gaze+=vec3(.41)*(1.-smoothstep(.04,.1,distance(p,vec2(.26,-.32))));
          float lid=1.-uBlink;
          vec3 fold=mix(line,uLid*.73,smoothstep(lid,lid+.15,vT.y));
          outgoingLight=mix(gaze,fold,smoothstep(lid-.09,lid,vT.y));
        }
        outgoingLight+=.55*uR*fr*lum*(.12+.88*clamp(wn.y*.7+.4,0.,1.));outgoingLight+=uF*(.25+fr);
        if(uD>.001)outgoingLight+=uE*smoothstep(.05,0.,dz-(uD*1.25-.05))*2.;
        #include <opaque_fragment>`);
      WI.fieldPaint.equipment(s);
      actorSurface(s);
    };
    m.userData = u; return m;
  }

  // ------------------------------------------------------------ poses
  // rt body offset, hip hip place, tor torso pitch/yaw/roll, hd head pitch/yaw, LF RF feet, LH RH hands (from the chest), ld shield normal or left blade, rd right blade
  const BASE = {
    hero: { rt: [0, 0, 0], hip: [0, .87, 0], tor: [.16, -.42, 0], hd: [-.05, .4], LF: [.15, 0, .3], RF: [-.22, 0, -.24], LH: [.2, .2, .44], RH: [-.36, .1, .16], ld: [.45, .05, 1], rd: [-.12, .9, .42] },
    foe: { rt: [0, 0, 0], hip: [0, .78, 0], tor: [.5, .3, 0], hd: [-.5, -.25], LF: [.2, 0, -.2], RF: [-.2, 0, .28], LH: [.3, .1, .3], RH: [-.24, .1, .42], ld: [-.35, .35, .9], rd: [.3, .45, .85] },
  };
  const CLIPS = {
    hero: {
      slash:  [.62, [.16, { tor: [.0, -1.0, -.1], RH: [-.42, .46, -.12], rd: [-.3, .7, -.7], hip: [0, .88, -.08] }], [.3, { tor: [.36, .45, .05], RH: [.18, .02, .46], rd: [.85, -.25, .4], hip: [0, .8, .22], rt: [0, 0, .5] }, 1], [.42, { tor: [.36, .55, .05], RH: [.24, -.05, .4], rd: [.95, -.35, .1], hip: [0, .8, .22], rt: [0, 0, .5] }], [.62, {}]],
      valiantblow: [.78, [.24, { tor: [-.2, -.75, 0], RH: [-.24, .72, -.1], rd: [.1, .5, -.85], hip: [0, .95, -.08] }], [.38, { tor: [.62, .2, 0], RH: [-.05, -.08, .5], rd: [.1, -.5, .85], hip: [0, .72, .26], rt: [0, 0, .62] }, 1], [.52, { tor: [.62, .2, 0], RH: [-.04, -.12, .48], rd: [.1, -.6, .8], hip: [0, .72, .26], rt: [0, 0, .62] }], [.78, {}]],
      heavyblow:   [.62, [.14, { tor: [.1, .1, 0], LH: [.2, .16, .24], hip: [0, .84, -.1] }], [.27, { tor: [.42, -.85, 0], LH: [.14, .22, .6], ld: [.75, .05, 1], hip: [0, .8, .3], rt: [0, 0, .72] }, 1], [.38, { tor: [.42, -.85, 0], LH: [.14, .22, .6], ld: [.75, .05, 1], hip: [0, .8, .3], rt: [0, 0, .72] }], [.62, {}]],
      block:  [.5, [.07, { tor: [.3, -.62, 0], LH: [.08, .36, .46], ld: [.7, .12, 1], hip: [0, .74, .02], hd: [.1, .55], RH: [-.36, .0, .05] }, 1], [.36, { tor: [.3, -.62, 0], LH: [.08, .36, .46], ld: [.7, .12, 1], hip: [0, .74, .02], hd: [.1, .55], RH: [-.36, 0, .05] }], [.5, {}]],
      payback:[.75, [.12, { tor: [.12, -1.05, 0], LH: [.3, .3, .3], ld: [1, .2, .4], RH: [-.4, .16, -.14], rd: [-.1, .05, 1], hip: [0, .8, -.05] }], [.24, { tor: [.42, .7, 0], RH: [-.1, .26, .64], rd: [-.62, .1, 1], hip: [0, .74, .34], rt: [0, 0, .74], LF: [.12, 0, .5] }, 1], [.44, { tor: [.42, .7, 0], RH: [-.1, .26, .62], rd: [-.62, .1, 1], hip: [0, .74, .34], rt: [0, 0, .74], LF: [.12, 0, .5] }], [.75, {}]],
      dodge:  [.6, [.13, { rt: [-1.0, 0, -.2], tor: [.4, -.2, .5], hip: [-.05, .62, 0], LF: [.42, 0, .1], RF: [-.3, 0, -.05] }, 1], [.34, { rt: [-1.1, 0, -.2], tor: [.34, -.2, .32], hip: [-.05, .68, 0], LF: [.36, 0, .1], RF: [-.3, 0, -.05] }], [.6, {}]],
      hit:    [.4, [.07, { tor: [-.28, -.1, .2], hd: [-.4, .1], hip: [0, .84, -.14], rt: [0, 0, -.2], LH: [.36, .1, .3] }, 1], [.4, {}]],
      guard:  [.4, [.07, { tor: [.2, -.6, 0], LH: [.1, .34, .36], ld: [.7, .12, 1], hip: [0, .72, -.16], rt: [0, 0, -.3], hd: [.15, .5] }, 1], [.22, { tor: [.24, -.6, 0], LH: [.1, .34, .4], ld: [.7, .12, 1], hip: [0, .74, -.1], rt: [0, 0, -.24] }], [.4, {}]],
      drink:  [.95, [.2, { LH: [.12, .5, .22], ld: [1, .3, .2], tor: [-.12, .05, 0], hd: [-.5, .1] }], [.6, { LH: [.1, .56, .2], ld: [1, .4, .2], tor: [-.2, .05, 0], hd: [-.62, .1] }], [.95, {}]],
      raise:  [.9, [.16, { RH: [-.3, .95, .1], rd: [-.05, 1, .05], tor: [-.16, .1, 0], hd: [-.45, 0], hip: [0, .96, 0], LH: [.42, .12, .22] }, 1], [.55, { RH: [-.3, .97, .1], rd: [-.05, 1, .05], tor: [-.16, .1, 0], hd: [-.45, 0], hip: [0, .96, 0], LH: [.42, .12, .22] }], [.9, {}]],
      throw:  [.6, [.16, { tor: [-.05, .5, 0], LH: [.42, .5, -.1], ld: [1, 0, .1] }], [.28, { tor: [.36, -.6, 0], LH: [.1, .4, .56], ld: [.6, -.3, 1], hip: [0, .84, .14] }, 1], [.6, {}]],
      stagger:[.7, [.12, { tor: [.5, .2, .3], hd: [.4, .2], hip: [0, .72, .24], rt: [0, 0, .7], LF: [.2, 0, .55], LH: [.42, -.05, .2], RH: [-.46, 0, .1], rd: [-.6, -.1, .8] }, 1], [.7, { tor: [.4, .1, .2], hip: [0, .74, .1] }]],
      finish: [1.5, [.45, { tor: [-.26, -.9, 0], RH: [-.24, .8, -.12], rd: [.05, .7, -.7], hip: [0, .97, -.1] }], [.62, { tor: [.75, .3, 0], RH: [.02, -.14, .52], rd: [.25, -.72, .75], hip: [0, .62, .34], rt: [0, 0, 1.3], LF: [.14, 0, .5] }, 1], [1.5, { tor: [.75, .3, 0], RH: [.04, -.18, .5], rd: [.25, -.8, .7], hip: [0, .62, .34], rt: [0, 0, 1.3], LF: [.14, 0, .5] }]],
      win:    [9, [.7, { tor: [-.02, -.1, 0], hd: [.18, .05], RH: [-.32, -.16, .12], rd: [-.2, -.85, .5], LH: [.36, -.02, .16], ld: [1, 0, .5], hip: [0, .94, 0], LF: [.13, 0, .1], RF: [-.14, 0, -.06], rt: [0, 0, .5] }], [9, { tor: [-.02, -.1, 0], hd: [.18, .05], RH: [-.32, -.16, .12], rd: [-.2, -.85, .5], LH: [.36, -.02, .16], ld: [1, 0, .5], hip: [0, .94, 0], LF: [.13, 0, .1], RF: [-.14, 0, -.06], rt: [0, 0, .5] }]],
      die:    [9, [.35, { tor: [.55, .2, .2], hip: [0, .5, 0], hd: [.5, 0], LH: [.4, -.1, .3], RH: [-.44, -.05, .3], rd: [-.4, -.2, .9], RF: [-.2, 0, -.45], LF: [.16, 0, .3] }], [.95, { tor: [.75, .1, .1], hip: [0, .46, 0], hd: [.6, 0], LH: [.42, -.1, .34], RH: [-.42, -.1, .36], rd: [-.7, -.35, .6], RF: [-.2, 0, -.5], LF: [.16, 0, .32] }], [1.5, { tor: [1.45, .1, .3], hip: [0, .17, .2], hd: [.1, .5], LH: [.5, .3, .2], ld: [.2, 1, .1], RH: [-.5, .4, .15], rd: [-.5, .9, 0], RF: [-.2, 0, -.62], LF: [.2, 0, -.55] }, 1], [9, { tor: [1.45, .1, .3], hip: [0, .17, .2], hd: [.1, .5], LH: [.5, .3, .2], ld: [.2, 1, .1], RH: [-.5, .4, .15], rd: [-.5, .9, 0], RF: [-.2, 0, -.62], LF: [.2, 0, -.55] }]],
    },
    foe: {
      stab:   [.46, [.13, { tor: [.36, .85, 0], LH: [.4, .1, -.02], ld: [-.3, .2, .9], hip: [0, .78, -.06] }], [.23, { tor: [.62, -.55, 0], LH: [.12, .22, .56], ld: [-.1, .05, 1], hip: [0, .72, .26], rt: [0, 0, .62] }, 1], [.46, {}]],
      evisW:  [9, [.42, { tor: [.05, .2, 0], hd: [-.2, -.1], LH: [.36, .82, .06], RH: [-.36, .82, .06], ld: [.35, .92, -.35], rd: [-.35, .92, -.35], hip: [0, .86, -.16], rt: [0, 0, -.25] }], [9, { tor: [-.12, .2, 0], hd: [-.15, -.1], LH: [.36, .88, -.06], RH: [-.36, .88, -.06], ld: [.35, .8, -.6], rd: [-.35, .8, -.6], hip: [0, .9, -.24], rt: [0, 0, -.4] }]],
      disembowel:   [.7, [.09, { tor: [.92, 0, 0], LH: [.1, -.02, .52], RH: [-.1, -.02, .52], ld: [-.5, -.5, .75], rd: [.5, -.5, .75], hip: [0, .62, .34], rt: [0, 0, 1.0], RF: [-.2, 0, .55] }, 1], [.34, { tor: [.95, 0, 0], LH: [.05, -.1, .5], RH: [-.05, -.1, .5], ld: [-.7, -.6, .5], rd: [.7, -.6, .5], hip: [0, .6, .34], rt: [0, 0, 1.0], RF: [-.2, 0, .55] }], [.7, {}]],
      kidneyW:[9, [.38, { tor: [.72, -.85, .1], hd: [-.7, .7], hip: [.05, .52, -.1], LH: [.34, .06, .34], RH: [-.42, -.04, -.32], rd: [-.75, -.2, -.5], ld: [-.5, .3, .8], RF: [-.34, 0, -.42], LF: [.24, 0, .34], rt: [.1, 0, -.35] }], [9, { tor: [.8, -1.1, .1], hd: [-.7, .95], hip: [.05, .46, -.16], LH: [.34, .06, .34], RH: [-.44, -.02, -.4], rd: [-.75, -.2, -.6], ld: [-.5, .3, .8], RF: [-.34, 0, -.45], LF: [.24, 0, .3], rt: [.1, 0, -.45] }]],
      gutpunch: [.7, [.1, { tor: [.86, .85, 0], hd: [-.7, -.6], hip: [0, .5, .3], RH: [.1, .12, .62], rd: [.75, .05, .7], LH: [.36, 0, -.1], rt: [-.1, 0, 1.05], RF: [-.2, 0, .6] }, 1], [.34, { tor: [.86, 1.0, 0], hd: [-.7, -.6], hip: [0, .5, .3], RH: [.22, .12, .55], rd: [1, .05, .3], LH: [.36, 0, -.1], rt: [-.1, 0, 1.05], RF: [-.2, 0, .6] }], [.7, {}]],
      sin1W:  [9, [.3, { tor: [.3, -.8, 0], RH: [-.44, .5, -.15], rd: [-.4, .75, -.5], hip: [0, .76, -.14], rt: [0, 0, -.2] }], [9, { tor: [.26, -1.0, 0], RH: [-.44, .55, -.25], rd: [-.4, .65, -.7], hip: [0, .76, -.18], rt: [0, 0, -.28] }]],
      sin1:   [.4, [.09, { tor: [.62, .7, 0], RH: [.16, .06, .56], rd: [.8, -.2, .6], hip: [0, .7, .28], rt: [0, 0, .82] }, 1], [.4, {}]],
      sin2W:  [9, [.22, { tor: [.3, 1.0, 0], LH: [.44, .5, -.15], ld: [.4, .75, -.5], hip: [0, .76, -.08], rt: [0, 0, 0] }], [9, { tor: [.26, 1.15, 0], LH: [.44, .52, -.25], ld: [.4, .65, -.7], hip: [0, .76, -.1], rt: [0, 0, -.05] }]],
      sin2:   [.5, [.08, { tor: [.62, -.7, 0], LH: [-.12, .06, .56], ld: [-.8, -.2, .6], hip: [0, .7, .28], rt: [0, 0, .86] }, 1], [.5, {}]],
      hit:    [.34, [.06, { tor: [.05, .1, -.25], hd: [.1, .2], hip: [0, .78, -.16], rt: [0, 0, -.18] }, 1], [.34, {}]],
      stag:   [9, [.1, { tor: [-.35, .2, .15], hd: [-.7, .3], LH: [.6, .35, .1], RH: [-.6, .4, .08], ld: [.8, .6, .1], rd: [-.8, .6, .1], hip: [0, .72, -.22], rt: [0, 0, -.42] }, 1], [.5, { tor: [.62, .3, .25], hd: [.35, .3], LH: [.4, -.15, .28], RH: [-.4, -.2, .26], ld: [.3, -.6, .7], rd: [-.3, -.6, .7], hip: [0, .66, -.12], rt: [0, 0, -.34] }], [9, { tor: [.68, .2, -.1], hd: [.4, .3], LH: [.4, -.18, .28], RH: [-.4, -.2, .26], ld: [.3, -.6, .7], rd: [-.3, -.6, .7], hip: [0, .66, -.1], rt: [0, 0, -.3] }]],
      crouch: [9, [.35, { tor: [.95, 0, 0], hd: [-.5, 0], hip: [0, .42, 0], LH: [.3, .1, .3], RH: [-.3, .1, .3] }], [9, { tor: [.95, 0, 0], hd: [-.5, 0], hip: [0, .42, 0] }]],
      leap:   [.6, [.01, { tor: [.2, 0, 0], LH: [.4, .85, .1], RH: [-.4, .85, .1], ld: [.2, .6, .8], rd: [-.2, .6, .8], hip: [0, 1.25, 0], LF: [.2, .5, -.3], RF: [-.2, .6, .1], rt: [0, .3, .2] }, 1], [.16, { tor: [.9, 0, 0], LH: [.12, 0, .55], RH: [-.12, 0, .55], ld: [-.2, -.6, .8], rd: [.2, -.6, .8], hip: [0, .66, .3], rt: [0, 0, 1.05] }, 1], [.6, {}]],
      kneel:  [9, [.3, { tor: [.35, .1, .3], hip: [0, .42, -.1], RF: [-.2, 0, -.42], LF: [.18, 0, .3], LH: [.36, -.3, .3], RH: [-.1, .02, .26], rd: [.6, .5, .3], ld: [.2, -.6, .8], hd: [.2, 0], rt: [0, 0, -.2] }], [9, { tor: [.5, .1, .16], hip: [0, .4, -.1], RF: [-.2, 0, -.42], LF: [.18, 0, .3], LH: [.36, -.36, .3], RH: [-.1, .02, .26], rd: [.6, .5, .3], ld: [.2, -.6, .8], hd: [-.35, 0], rt: [0, 0, -.2] }]],
      die:    [9, [.12, { tor: [-.35, .2, .1], hd: [-.7, .2], hip: [0, .55, -.2], LH: [.6, .4, 0], RH: [-.6, .4, 0], rt: [0, 0, -.3] }, 1], [.75, { tor: [-1.45, .15, .1], hd: [-.2, .5], hip: [0, .14, -.35], LH: [.55, .45, -.05], RH: [-.55, .3, -.1], ld: [.9, .3, 0], rd: [-.9, .2, 0], LF: [.24, 0, .36], RF: [-.2, .02, .42], rt: [0, 0, -.5] }, 1], [9, { tor: [-1.5, .15, .1], hd: [-.15, .6], hip: [0, .12, -.35], LH: [.55, .42, -.05], RH: [-.55, .3, -.1], ld: [.9, .3, 0], rd: [-.9, .2, 0], LF: [.24, 0, .36], RF: [-.2, .02, .42], rt: [0, 0, -.5] }]],
      gloat:  [9, [.8, { tor: [.2, .1, 0], hd: [.15, 0], hip: [0, .88, 0], LH: [.36, -.2, .1], RH: [-.36, -.2, .1], ld: [.1, -.8, .5], rd: [-.1, -.8, .5], rt: [0, 0, .5] }], [9, { tor: [.55, .1, 0], hd: [.1, 0], hip: [0, .8, 0], LH: [.3, -.2, .3], RH: [-.3, -.2, .1], ld: [.1, -.8, .5], rd: [-.1, -.8, .5], rt: [0, 0, .6] }]],
    },
  };
  const KEYS = Object.keys(BASE.hero), clone = p => { const o = {}; for (const k of KEYS) o[k] = p[k].slice(); return o; };

  // ------------------------------------------------------------ cloth cape
  class Cape {
    constructor(mat, col, trim, W, H, w, len, ragged) {
      this.W = W; this.H = H; this.p = []; this.q = []; this.w = w; this.len = len; this.mw = 1; const c = [], idx = [];
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { this.p.push(V()); this.q.push(V()); const e = j === H - 1 || (!ragged && (i === 0 || i === W - 1)); c.push(...(e ? trim : col.map(v => v * (1.15 - .4 * Math.abs(Math.sin(i * 1.9)))))); }
      for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) { if (ragged && j > H - 4 && Math.sin(i * 7.3) * 2 + j > H - 2.2) continue; const a = j * W + i; idx.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); }
      const g = this.g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(W * H * 3), 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setAttribute('aM', new T.BufferAttribute(new Float32Array(W * H), 1)); g.setAttribute('aK', new T.BufferAttribute(new Float32Array(W * H).fill(2), 1)); { const q = []; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) q.push(i / (W - 1) * w, j / (H - 1) * len); g.setAttribute('aT', new T.Float32BufferAttribute(q, 2)); } g.setIndex(idx); g.computeVertexNormals();
      this.mesh = new T.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.first = true;
    }
    update(dt, chest, root, t, gust) {
      const { W, H, p, q } = this, inv = new T.Matrix4().copy(root.matrixWorld).invert(), v = V(), back = V(0, 0, -1).transformDirection(root.matrixWorld), rowL = this.len / (H - 1);
      for (let i = 0; i < W; i++) { const u = i / (W - 1) * 2 - 1; v.set(u * this.w * .5, .5 - .05 * u * u, -.2 - .055 * (1 - u * u)).applyMatrix4(chest.matrixWorld); p[i].copy(v); q[i].copy(v); }
      if (this.first) { this.first = false; for (let j = 1; j < H; j++) for (let i = 0; i < W; i++) { p[j * W + i].copy(p[i]).add(V(0, -j * rowL, 0)).addScaledVector(back, j * .03); q[j * W + i].copy(p[j * W + i]); } }
      const h = Math.min(dt, .033), h2 = h * h;
      for (let j = 1; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i, a = p[k], b = q[k]; v.copy(a).sub(b).multiplyScalar(.965); if (v.length() > .35) v.setLength(.35); b.copy(a); a.add(v);
        a.y -= 9 * h2; const g = gust * (1.3 + Math.sin(t * 2.3 + i * .5 + j * .6) + .6 * Math.sin(t * 5.1 + i)); a.x += g * h2 * 1.5; a.addScaledVector(back, g * h2 * 1.6); }
      const colL = i => (this.w * (1)) / (W - 1);
      for (let n = 0; n < 5; n++) {
        for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i;
          if (i < W - 1) { const a = p[k], b = p[k + 1], L = colL() * (1 + j * .055); v.copy(b).sub(a); const d = v.length() || 1; v.multiplyScalar((d - L) / d * (j ? .5 : 0)); a.add(v); b.sub(v); }
          if (j < H - 1) { const a = p[k], b = p[k + W]; v.copy(b).sub(a); const d = v.length() || 1; v.multiplyScalar((d - rowL) / d * (j ? .5 : 1)); if (j) a.add(v); b.sub(v); } }
        for (let j = 1; j < H; j++) for (let i = 0; i < W; i++) { const a = p[j * W + i]; if (a.y < .04) a.y = .04; }
      }
      const c = V().setFromMatrixPosition(chest.matrixWorld).applyMatrix4(inv);
      const P = this.g.attributes.position;
      for (let j = 1; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i; v.copy(p[k]).applyMatrix4(inv); if (v.y > .2 && Math.abs(v.x - c.x) < .4) { const lim = c.z - (this.w > .4 ? .29 : .215) + Math.max(0, .1 - v.y + c.y - .1) * .12; if (v.y > c.y + .62) { v.y = c.y + .62; p[k].copy(v).applyMatrix4(root.matrixWorld); } if (v.z > lim) { v.z = lim; p[k].copy(v).applyMatrix4(root.matrixWorld); } } }
      for (let k = 0; k < p.length; k++) P.setXYZ(k, p[k].x, p[k].y, p[k].z);
      P.needsUpdate = true; this.g.computeVertexNormals();
    }
  }

  class Trail { // glowing ribbon behind a blade
    constructor(scene, col) { this.n = 36; const g = this.g = new T.BufferGeometry(), idx = []; g.setAttribute('position', new T.BufferAttribute(new Float32Array(this.n * 6), 3)); g.setAttribute('u', new T.BufferAttribute(new Float32Array(this.n * 4), 2));
      for (let i = 0; i < this.n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } for (let i = 0; i < this.n; i++) { g.attributes.u.setXY(i * 2, i / (this.n - 1), 0); g.attributes.u.setXY(i * 2 + 1, i / (this.n - 1), 1); } g.setIndex(idx);
      this.a = { value: 0 }; this.c = { value: new T.Vector3(...col) };
      const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { a: this.a, c: this.c }, vertexShader: 'attribute vec2 u;varying vec2 v;void main(){v=u;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform float a;uniform vec3 c;void main(){float f=pow(clamp(1.-v.x,0.,1.),1.6)*smoothstep(.35,.95,v.y)*smoothstep(1.,.96,v.y)*.3;gl_FragColor=vec4(c*f*a,1.);}' }));
      m.frustumCulled = false; m.renderOrder = 7; scene.add(m); this.mesh = m; this.h = []; this.on = 0; }
    update(dt,b,t){
      this.on=Math.max(0,this.on-dt);
      this.a.value+=((this.on>0?1:0)-this.a.value)*Math.min(1,dt*(this.on>0?40:9));
      // Sample grip and tip in world space over the same shutter interval
      // at every frame rate. A paused pose, camera pan or teleport adds no arc.
      const span=.145,h=this.h;
      if(h.length&&(dt>span||h[0].base.distanceToSquared(b)>4))h.length=0;
      if(dt>0||!h.length){
        for(const q of h)q.age+=dt;
        while(h.length>1&&h[h.length-2].age>=span)h.pop();
        h.unshift({base:b.clone(),axis:t.clone().sub(b),age:0});
        h.length=Math.min(h.length,64);
      }
      this.mesh.visible=this.a.value>.015;
      if(!this.mesh.visible)return;
      const p=this.g.attributes.position,base=V(),tip=V(),length=t.distanceTo(b);
      for(let i=0,j=0;i<this.n;i++){
        const age=span*i/(this.n-1);
        while(j+1<h.length&&h[j+1].age<age)j++;
        const a=h[j],c=h[j+1]||a,u=c===a?0:(age-a.age)/(c.age-a.age);
        base.lerpVectors(a.base,c.base,u);
        tip.lerpVectors(a.axis,c.axis,u).setLength(length).add(base);
        p.setXYZ(i*2,base.x,base.y,base.z);
        p.setXYZ(i*2+1,tip.x,tip.y,tip.z);
      }
      p.needsUpdate=true;
    }
  }

  // ------------------------------------------------------------ motion
  // A pose is 53 numbers: hips 3, then turns of pelvis, chest and head (4 each), each arm as wrist, elbow and grip (3, 3, 4, in arm lengths from the
  // shoulder, seen from the chest), each leg as ankle, knee and foot direction (3, 3, 3, in leg lengths from the hip). Any body can wear any pose.
  const NP = 53, QUATS = [3, 7, 11, 21, 31], qa = new T.Quaternion(), qb = new T.Quaternion();
  const BAKED = {}; for (const k in MOVES) { const [d, n, s] = MOVES[k], b = atob(s), f = new Float32Array(n * NP); for (let i = 0; i < f.length; i++) { const v = b.charCodeAt(i * 2) | b.charCodeAt(i * 2 + 1) << 8; f[i] = (v > 32767 ? v - 65536 : v) / 8192; } BAKED[k] = { d, n, f };
    }
  function mix(out, a, b, k, from = 0, to = NP) { // out = a towards b
    for (let i = from; i < to; i++) if (!QUATS.includes(i)) out[i] = a[i] + (b[i] - a[i]) * k; else { const s = a[i] * b[i] + a[i + 1] * b[i + 1] + a[i + 2] * b[i + 2] + a[i + 3] * b[i + 3] < 0 ? -1 : 1; let l = 0; const q = [0, 0, 0, 0]; for (let j = 0; j < 4; j++) { q[j] = a[i + j] + (b[i + j] * s - a[i + j]) * k; l += q[j] * q[j]; } l = Math.sqrt(l) || 1; for (let j = 0; j < 4; j++) out[i + j] = q[j] / l; i += 3; }
    return out; }
  const sampleA = new Float32Array(NP), sampleB = new Float32Array(NP);
  function sample(out, clip, t, loop) { const u = (loop ? ((t / clip.d) % 1 + 1) % 1 : Math.max(0, Math.min(1, t / clip.d))) * (clip.n - 1), i = Math.min(clip.n - 2, u | 0); return mix(out, clip.f.subarray(i * NP, i * NP + NP), clip.f.subarray((i + 1) * NP, (i + 2) * NP), u - i); }
  const BODY = { hero: { ua: .31, fa: .3, th: .45, sh: .47, sx: .27, sy: .43, hy: .57 }, foe: { ua: .31, fa: .3, th: .45, sh: .46, sx: .21, sy: .4, hy: .5 } }, ANKLE = .05;
  const basis = (y, zh) => { const x = y.clone().cross(zh).normalize(), z = x.clone().cross(y); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)); };
  // Hand-written poses use places for hands, feet and hips. This turns one into the 53 numbers.
  function fromKeys(kind, c, L = BODY[kind]) {
    const o = new Float32Array(NP), leg = L.th + L.sh, arm = L.ua + L.fa, rt = c.rt || [0, 0, 0], e = (a, b, d) => new T.Quaternion().setFromEuler(new T.Euler(a, b, d, 'YXZ')), Q = e(...c.tor), Qp = e(c.tor[0] * .35, c.tor[1] * .4, c.tor[2] * .4), Qi = Q.clone().invert();
    const hip = V(...c.hip).add(V(...rt)); o.set([hip.x / leg, (hip.y - ANKLE - .04) / leg + .08, hip.z / leg]); o.set(Qp.toArray(), 3); o.set(Q.toArray(), 7); o.set(Q.clone().multiply(e(c.hd[0], c.hd[1], 0)).toArray(), 11);
    const bend = (A, B, l1, l2, hint) => { const d = B.clone().sub(A), D = Math.min(d.length(), (l1 + l2) * .997), n = d.normalize(), a = Math.max(-1, Math.min(1, (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D))), h = hint.addScaledVector(n, -hint.dot(n)).normalize(); return [A.clone().addScaledVector(n, D), A.clone().addScaledVector(n, a * l1).addScaledVector(h, Math.sqrt(1 - a * a) * l1)]; };
    for (const s of [1, -1]) { const k = s > 0 ? 'L' : 'R', at = s > 0 ? 15 : 25, lt = s > 0 ? 35 : 44, sj = V(s * L.sx, L.sy, 0), hv = V(...c[k + 'H']).add(V(0, .2, 0)), [w, el] = bend(sj, hv, L.ua, L.fa, V(s * .75, -.7, -.6)), dir = V(...c[k === 'L' ? 'ld' : 'rd']).normalize();
      let g; if (kind === 'hero' && s > 0) { const up = V(0, 1, 0).applyQuaternion(Qi), u = up.addScaledVector(dir, -up.dot(dir)).normalize(); g = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(u.clone().cross(dir), u, dir)); } else g = basis(dir, Math.abs(dir.z) > .9 ? V(0, 1, 0) : V(0, 0, 1));
      o.set(w.sub(sj).divideScalar(arm).toArray(), at); o.set(el.sub(sj).divideScalar(arm).toArray(), at + 3); o.set(g.toArray(), at + 6);
      const hj = V(s * .1, -.04, 0).applyQuaternion(Qp).add(hip), f = V(...c[k + 'F']).add(V(...rt)); f.y += ANKLE; const [a, kn] = bend(hj, f, L.th, L.sh, V(s * .22, 0, 1)), lift = Math.min(.8, Math.max(0, hj.z - a.z - .1) * 1.1), yaw = s * .3;
      o.set(a.sub(hj).divideScalar(leg).toArray(), lt); o.set(kn.sub(hj).divideScalar(leg).toArray(), lt + 3); o.set([Math.sin(yaw) * Math.cos(lift + REST), -Math.sin(lift + REST), Math.cos(yaw) * Math.cos(lift + REST)], lt + 6); }
    return o; }
  // KayKit holds a shield sideways to ours: turn the left grip a quarter for the shield bearer
  const SHIELD = {}; { const q = new T.Quaternion().setFromAxisAngle(V(0, 0, 1), -Math.PI / 2); for (const k in BAKED) { const c = BAKED[k], f = c.f.slice(); for (let i = 0; i < c.n; i++) qa.fromArray(f, i * NP + 21).multiply(q).toArray(f, i * NP + 21); SHIELD[k] = { d: c.d, n: c.n, f }; } }
  const REST = (() => { const f = BAKED.idle.f; return Math.asin(-f[42]); })(); // how far toes sit below the ankle when standing
  const full = (kind, o) => Object.assign(clone(BASE[kind]), o), STANCE = { hero: fromKeys('hero', full('hero', {})), foe: fromKeys('foe', full('foe', {})) };
  { // the traveller's own walk: upright, sword low, unhurried
    const n = 25, f = new Float32Array(n * NP), foot = a => [Math.sin(a) * .36, Math.max(0, Math.cos(a)) * .15];
    for (let i = 0; i < n; i++) { const w = i / (n - 1) * Math.PI * 2, s = Math.sin(w), k = Math.cos(w), [lz, ly] = foot(w), [rz, ry] = foot(w + Math.PI);
      f.set(fromKeys('hero', { LF: [.1, ly, lz], RF: [-.1, ry, rz], hip: [.018 * k, .915 + .018 * Math.cos(w * 2 + .6), 0], tor: [.13, -.1 * s, .02 * k], hd: [.02, .1 * s], LH: [.34, -.06 + .03 * s, .14 - .13 * s], ld: [1, 0, .35], RH: [-.33, -.13, .06 + .17 * s], rd: [-.1, -.5 + .1 * s, .95] }), i * NP); }
    SHIELD.stride = { d: 1.23, n, f }; }
  const KEYED = {}; for (const kind of ['hero', 'foe']) { KEYED[kind] = {}; for (const n in CLIPS[kind]) KEYED[kind][n] = CLIPS[kind][n].slice(1).map((k, i, a) => ({ t: k[0], p: Object.keys(k[1]).length ? fromKeys(kind, full(kind, k[1])) : null, fast: k[2] })); }
  // How far each walk carries the body in one cycle, so feet do not slide
  const GAIT = {}; for (const [k, ax] of [['walk', 2], ['run', 2], ['back', 2], ['left', 0], ['right', 0]]) { const c = BAKED[k]; let lo = 9, hi = -9; for (let i = 0; i < c.n; i++) { const v = c.f[i * NP + 35 + ax]; lo = Math.min(lo, v); hi = Math.max(hi, v); } GAIT[k] = Math.max(.35, (hi - lo) * 2 * .92); }

  // What each action looks like: which motion, its slice of time, when steel meets the target, how much the legs join in, and which blade glows
  const ACT = {
    hero: { chop: ['chop', .1, 1.0, .5], leapchop: ['leapchop', 0, 1.3, .68], diag: ['diag', .1, .95, .42], slice: ['slice', .1, 1.25, .55], stab: ['stab', .2, 1.4, .72], kick: ['kick', 0, .9, .4], hitA: ['hitA', 0, .6, .12], hitB: ['hitB', 0, .8, .14], dodgeB: ['dodgeB', 0, .4, .1], dodgeL: ['dodgeL', 0, .4, .1], dodgeR: ['dodgeR', 0, .4, .1] },
    foe: { diag: ['diag', .1, .95, .42], chop: ['dualChop', .1, 1.2, .55], slice: ['dualSlice', .05, 1.1, .5], stab: ['dualStab', .25, 1.4, .72], kick: ['kick', 0, .9, .4], hitA: ['hitA', 0, .6, .12], hitB: ['hitB', 0, .8, .14], throw: ['throw', .1, 1.2, .6], dodgeB: ['dodgeB', 0, .4, .1], dodgeL: ['dodgeL', 0, .4, .1], dodgeR: ['dodgeR', 0, .4, .1] },
  };
  // Seconds in the source clips, measured at the blade tip. The last
  // value is the new real-time lead. Keep the authored release speed.
  const cuts={
    diag:[.286,.418,.096], slice:[.191,.272,.084], dualSlice:[.493,.647,.112],
    chop:[.497,.619,.112], dualChop:[.366,.488,.096],
    stab:[.32,.445,.083], dualStab:[.325,.454,.083],
    valiantblow:[.24,.38,.108], heavyblow:[.14,.27,.09]
  };
  const LANDS = { heavyblow: .27, valiantblow: .38, disembowel: .09, gutpunch: .1, sin1: .09, sin2: .08, throw: .28, leap: .16, finish: .62 };
  KEYED.hero.stunned = [{ t: .2, p: fromKeys('hero', { tor: [.44, -.1, .1], hd: [.45, .1], hip: [0, .74, 0], LF: [.2, 0, .16], RF: [-.22, 0, -.1], LH: [.4, -.16, .22], RH: [-.42, -.14, .2], ld: [1, -.1, .6], rd: [-.4, -.5, .8] }) }];
  // All parts of a body become one mesh that is drawn in one go; each part stays an object that can be moved
  // Keep the underlying dye kind in the units digit of aK.
  function heldSurface(item) {
    switch(item?.slot){
      case 'sd': return 20;
      case 'd': return 30;
      case 's': case 'S': return 40;
      case 'A': case 'a': case 'P': return 50;
      default: return 10;
    }
  }
  function join(B, root, mat, main, off) {
    const names = Object.keys(B).filter(k => B[k].isMesh), bones = [], A = {}, sizes = { position: 3, normal: 3, color: 3, aM: 1, aK: 1, aT: 2 }, total = names.reduce((n, k) => n + B[k].geometry.attributes.position.count, 0), si = new Uint8Array(total * 4), sw = new Float32Array(total * 4); let at = 0;
    for (const a in sizes) A[a] = new Float32Array(total * sizes[a]);
    // The mantle has a second influence over the sword arm. Its hem
    // stitching shares the same weights, including in the shadow pass.
    let drape=false;
    const string=main?.slot==='ra';
    names.forEach((k,i)=>{
      const g=B[k].geometry,n=g.attributes.position.count,b=new T.Bone();
      for(const a in sizes) A[a].set(g.attributes[a].array,at*sizes[a]);
      const offset=k==='wR'?heldSurface(main):k==='wL'?heldSurface(off):0;
      for(let v=at;v<at+n;v++){
        A.aK[v]+=offset;
        si[v*4]=i; sw[v*4]=1;
        // Only the two inner rings move. The outer ends stay on the limbs.
        if(string&&k==='wR'&&v-at>=g.userData.stringStart&&Math.abs(A.position[3*v+1])<.01)
          si[v*4]=names.length;
        if(k==='chest'&&A.aK[v]>=8){
          const x=A.position[3*v],y=A.position[3*v+1];
          const weight=T.MathUtils.smoothstep(-x,.08,.32)*(1-T.MathUtils.smoothstep(y,.21,.53));
          si[v*4+1]=names.length+Number(string); sw[v*4+1]=weight; sw[v*4]=1-weight;
          drape=true;
        }
      }
      at+=n;
      while(B[k].children.length)b.add(B[k].children[0]);
      g.dispose();root.add(b);bones.push(b);B[k]=b;
    });
    if(string){B.nock=new T.Bone();root.add(B.nock);bones.push(B.nock);}
    if(drape){B.drape=new T.Bone();root.add(B.drape);bones.push(B.drape);}
    const g = new T.BufferGeometry(); for (const a in sizes) g.setAttribute(a, new T.BufferAttribute(A[a], sizes[a])); g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4));
    const m = new T.SkinnedMesh(g, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; root.add(m); m.bind(new T.Skeleton(bones, bones.map(() => new T.Matrix4())), new T.Matrix4()); return m; }
  // Bind carry points to the actual grips. The rotation, shaft and secondary
  // hand all follow the same transform during wind-up, impact and recovery.
  const support = {S:-.15, M:-.233, A:-.252, T:-.358, P:-.394, gu:.265};
  const tips = {T:.89, P:1.24, S:1.24, M:.87, A:.89, s:.95, m:.61, a:.64, d:.49, gu:.805, ra:.73};
  function carriage(f,lean) {
    const slot=f.main?.slot, staff=slot==='T', bow=slot==='ra', rifle=slot==='gu', pole=slot==='P';
    const heavy=f.main?.two&&!staff, dual=f.off?.mel, low=slot==='d', shield=f.off?.slot==='sd';
    const hx=f.L.sx, hand=hx+.104, spread=hx*.4+.102;
    const stance={
      hip:[heavy?-.048:.037,heavy||low?.886:.93,-.012],
      tor:[lean+ (low?.175:heavy?.117:.046),bow?.365:staff?.183:heavy?-.30:-.244,heavy?-.067:.048],
      hd:[-.06-lean,bow?-.33:staff?-.16:.205],
      LF:[spread,0,bow?-.148:heavy?.236:.175],RF:[-spread-.023,0,bow?.21:-.164],
      RH:[-hand,-.152,.221],LH:[hand+.018,-.259,.099],
      rd:[-.253,.84,.82],ld:[.651,.03,1]
    };
    // Resting weight and the line of the free arm carry through into the run cycle.
    if(f.race==='troll'||f.race==='undead'){
      stance.tor[0]+=.175; stance.hd[0]-=.15;
      stance.hip[1]-=.068;
      stance.LH=[hand-.052,-.42,.217]; stance.RH[1]-=.102;
    } else if(f.race==='orc'||f.race==='horned'){
      stance.LF[0]+=.061;stance.RF[0]-=.061;
      stance.tor[1]-=.17;stance.hd[1]+=.17;
      stance.LH=[hand+.044,-.225,.264];
    } else if(f.race==='elf'||f.race==='skyhigh'){
      stance.tor[1]+=.52;stance.hd[1]-=.54;
      stance.LH=[hand-.035,-.267,-.12];
      stance.RH=[-hand-.064,-.129,.213]; stance.rd=[-.82,.68,.19];
    }
    if(f.race==='human' && !heavy&&!staff&&!bow&&!rifle&&!dual&&!shield&&!low){
      stance.hip=[.074,.912,-.019];
      stance.LF=[.173,0,.074];stance.RF=[-.269,0,-.216];
      stance.tor=[.042,-.36,-.073];stance.hd=[-.052,.51];
      stance.LH=[hand-.06,-.198,.142];stance.RH=[-hand-.025,-.196,.24];
      stance.rd=[-.59,.78,.39];
    }
    if (f.robe) {
      stance.hip=[.016,.961,0];
      stance.LF=[.128,0,.052]; stance.RF=[-.133,0,-.075];
    }
    if (shield) stance.LH=[hx+.048,.032,.368];
    if (dual) {
      stance.LH=[hand-.024,-.041,.342];
      stance.ld=[.27,.035,1];
    }
    if (low) {
      stance.RH=[-hand-.037,-.21,.206];
      stance.rd=[-.31,-.34,1];
    }
    if (heavy || staff) {
      stance.RH=staff?[-.221,.096,.378]:[-.135,.104,.414];
      stance.rd=staff?[-.557,.792,-.17]:pole?[-.693,.61,.483]:[-.415,.553,.782];
    }
    if (bow) {
      stance.RH=[-hand,-.068,.412];
      stance.rd=[-.465,.872,-.087];
    }
    if (rifle) {
      stance.RH=[-.171,-.018,.323];
      stance.rd=[.752,.486,.557];
    }
    // Broader frames brace lower, but width must not also fan the
    // weapon out. Use the shoulder as the anchor and factor in arm reach.
    const axe=slot==='a', reach=f.L.ua+f.L.fa;
    const brace=T.MathUtils.smoothstep(hx,.25,.37);
    if(axe){
      stance.hip=[-.035*brace,.93-.115*brace,-.02];
      stance.LF=[spread+.11*brace,0,.175+.085*brace];
      stance.RF=[-spread-.023-.105*brace,0,-.164-.046*brace];
      stance.tor=[lean+.055+.19*brace,-.065,-.04];
      stance.hd=[-lean-.055-.19*brace,.065];
      stance.RH=[-hx-.14,.22-reach*(.88-.17*brace),.105+.115*brace];
      stance.rd=[-.19,-.21+.12*brace,1];
      if(!dual&&!shield)stance.LH=[hand+.05*brace,-.26,.12+.13*brace];
    }
    if(staff){
      stance.tor=[lean+.018,.105,0];stance.hd=[-.05-lean,-.105];
      stance.RH=[-hand-.085,.02,.33];stance.rd=[0,1,.02];
      stance.LH=[hand-.04,-.30,.08];
    }
    const pose = changes=>{
      const keys={...stance,...changes};
      const stride=(f.L.th+f.L.sh)/.92;
      keys.hip=keys.hip.map((v,i)=>i===1 ? .09+(v-.09)*stride : v);
      for(const name of ['LF','RF']) keys[name]=keys[name].map((v,i)=>i===2?v*stride:v);
      const p=fromKeys(f.kind,keys,f.L);
      if(axe){
        // Author the low carry in the actor's frame. A forward torso lean
        // should not drive the blade into the ground.
        const torso=new T.Quaternion().fromArray(p,7);
        const grip=basis(V(...keys.rd).normalize(),V(-1,0,.24));
        grip.multiply(new T.Quaternion().setFromAxisAngle(V(0,1,0),-.48));
        grip.premultiply(torso.invert()).toArray(p,31);
      }
      if(bow || rifle) {
        const yaw=bow ? changes.hd ? -.50 : -1.28 : 1.57;
        new T.Quaternion().fromArray(p,31).multiply(new T.Quaternion().setFromAxisAngle(V(0,1,0),yaw)).toArray(p,31);
      }
      return p;
    };
    f.ready=pose({});
    f.carry=pose(axe?{}:staff?{RH:[-hand-.09,.11,.36],rd:[-.11,.95,.29]}:
      heavy?{RH:[-.114,.025,.354],rd:[-.536,.318,.782]}:
      bow||rifle?{}:{RH:[-hand,-.152,.16],rd:[-.284,-.422,.90]});
    // The right hand drives the focus forward. A bow instead extends the
    // bow arm and brings the opposite hand to the string at full draw.
    const wind=bow?{tor:[.028,.54,-.057],hd:[-.074,-.522],RH:[-.232,.282,.50],rd:[-.076,1,.021]}:
      rifle?{tor:[.09,-.235,0],RH:[-.177,.192,.312],rd:[.154,.18,1]}:
      {tor:[-.135,-.448,-.058],hd:[-.02,.423],RH:staff?[-.139,.36,.339]:[-hand,.284,.263],
        rd:[-.572,.791,-.153],LH:[.39,.128,.30]};
    const release=bow?{...wind,RH:[-.228,.23,.583],tor:[.049,.414,-.09],hd:[-.062,-.404]}:
      rifle?{...wind,RH:[-.185,.179,.236],rd:[.245,.316,1]}:
      {hip:[.021,.876,.076],tor:[.173,.281,.042],hd:[-.116,-.269],RH:[-.145,.245,.532],
        rd:[-.278,.508,.84],LH:[.36,.011,.163]};
    f.castKeys=[{t:.175,p:pose(wind)},{t:.28,p:pose(release),fast:true},{t:.368,p:pose(release)},{t:.748,p:f.ready}];
    f.grip=bow?V(0,0,-.26):support[slot]?V(slot==='gu'?-.062:0,support[slot],0):null;
    f.tipHeight=tips[slot]||.12;
  }

  // The secondary hand is a fixed vector from the primary. Translating the
  // left shoulder by that vector makes the common reach a lens between two
  // spheres. Project into it once so neither hand ever slips along the haft.
  function hold(target,r,l,offset,reach) {
    const mid=l.clone().sub(offset).lerp(r,.5);
    const axis=r.clone().sub(mid), half=axis.length();
    if(half<.0001) return target.sub(mid).clampLength(0,reach).add(mid);
    axis.divideScalar(half);
    const d=target.sub(mid), x=d.dot(axis);
    d.addScaledVector(axis,-x);
    // Scale around the farther shoulder first. Pure axial clamping would
    // collapse both wrists into the chest on a wide cross-body swing.
    const far=half+Math.abs(x);
    const scale=Math.min(1,reach/Math.sqrt(far*far+d.lengthSq()));
    const a=Math.sign(x)*Math.max(0,far*scale-half);
    const radius=Math.sqrt(Math.max(0,reach*reach-(half+Math.abs(a))**2));
    return d.clampLength(0,radius).addScaledVector(axis,a).add(mid);
  }
  class Fighter {
    constructor(kind, scene) {
      const hero = this.hero = kind === 'hero'; this.kind = kind; this.mat = material(hero ? [.34, .56, .66] : [.62, .3, .26]); this.u = this.mat.userData;
      this.root = new T.Group(); this.scene = scene; scene.add(this.root);
      this.trR = new Trail(scene, hero ? [1.5, 2.1, 2.5] : [2.6, .5, .35]); this.trL = new Trail(scene, hero ? [1.4, 1.2, .8] : [2.6, .5, .35]);
      this.L = BODY[kind]; this.clips = hero ? SHIELD : BAKED; this.clock = Math.random() * 9; this.mode = 'guard'; this.walk = 0; this.stun = false; this.guarding = false; this.flash = V(); this.gust = 1; this.dis = this.disTo = 0; this.vel = V(); this.v = V(); this.gait = 0; this.act = null; this.look = 0;
      this.cur = STANCE[kind].slice(); this.from = this.cur.slice(); this.legs = this.cur.slice(); this.tgt = this.cur.slice(); this.fade = 1; this.fadeT = .12; this.kick = V(); this.kickV = V(); this.guardK = 0; this.stunK = 0; this.sneak = 0;
    }
    releaseDemo(){
      if(!this.demo)return;
      this.demo.dispatchEvent({type:'release'});
      this.demo.geometry.dispose();
      this.demo.skeleton.dispose();
      this.demo.material.dispose();
      this.demo=null;
    }
    dress(c) {
      const eq = c.eq || c.gear || {};
      const key = [c.race,c.body,c.cls,c.spec,...Object.values(WI.look(c)),...WI.POS.map(p=>eq[p])].join('|');
      if (key === this.lookKey) return this;
      const modelId=DemoBodies.id(c);
      const source=DemoBodies.ready(c)?null:DemoBodies.request(modelId);
      const {B,L,skin,height,cloak,edge,main,off,lean,pants} = window.outfit(Kit,this.mat,c,BODY[this.kind]);
      this.releaseDemo();
      if (this.body) {
        this.body.skeleton.dispose(); this.body.geometry.dispose(); this.root.clear();
        this.scene.remove(this.cape.mesh); this.cape.g.dispose();
      }
      this.u.uLid.value.fromArray(skin);
      this.blinkIn=2.9; this.race=c.race; this.L=L; this.B=B; this.root.scale.setScalar(height);
      this.body=join(B,this.root,this.mat,main,off);
      this.demoLean=lean;
      // Build the rig once. Until the skin is bound neither the rig's
      // equipment nor its separate cape may contribute to a render pass.
      this.body.visible=false;
      this.loadFailed=false;
      this.retryModel=null;
      if(!source){
        this.demo=DemoBodies.fit(this,c,skin,pants);
        this.body.visible=true;
      }else{
        const rig=this.body, draft={...c,eq:{...eq},appearance:WI.look(c)};
        const bind=asset=>{
          if(this.body!==rig || !this.lookKey || this.demo)return;
          if(!asset){
            this.loadFailed=true;
            this.retryModel=()=>{
              this.loadFailed=false;
              this.retryModel=null;
              DemoBodies.request(modelId).then(bind);
            };
            return;
          }
          this.demo=DemoBodies.fit(this,draft,skin,pants);
          this.demo.layers.enable(1);
        };
        source.then(bind);
      }
      this.root.traverse(o=>o.layers.enable(1));
      this.cloaked=!!cloak;
      this.cape=new Cape(this.mat,cloak||BLACK,edge,10,14,.4*height,1.02*height);
      this.cape.mesh.layers.enable(1); this.cape.mesh.visible=!!cloak && !!this.demo; this.scene.add(this.cape.mesh);
      this.main=main; this.off=off; this.lookKey=key;
      this.robe=!!eq.ch && WI.item(eq.ch)?.arm==='c';
      carriage(this,lean);
      this.restWeight=1;
      this.cur.set(this.ready);
      for(const trail of [this.trL,this.trR]){
        trail.h=[]; trail.a.value=trail.on=0; trail.mesh.visible=false;
      }
      return this;
    }
    dispose() {
      this.lookKey=null; this.retryModel=null; this.releaseDemo();
      this.scene.remove(this.root,this.cape.mesh,this.trR.mesh,this.trL.mesh);
      this.body.skeleton.dispose(); this.body.geometry.dispose(); this.mat.dispose(); this.cape.g.dispose();
      for (const t of [this.trL,this.trR]) { t.g.dispose(); t.mesh.material.dispose(); }
    }
    // Play an action so that its blow lands after `hit` seconds; the wind-up stretches or shrinks to fit.
    // Player melee only. Never shorten an opponent's warning or a cast.
    strikeLead(name, fallback){
      const clip=ACT[this.kind][name]?.[0]||name;
      return cuts[clip]?.[2]??fallback;
    }
    play(name, hit, opt = {}) {
      const casting=name==='throw' && (this.grip || !this.hero);
      const a = casting ? null : ACT[this.kind][name], k = casting ? this.castKeys : KEYED[this.kind][name]; if (!a && !k) return; this.from.set(this.cur); this.fade = 0; this.fadeT = opt.fade || .1; this.name = name;
      if (a) { const c = this.clips[a[0]], lead = a[3] - a[1]; this.air = /leap|dodge/.test(name); this.act = { c, t: a[1], end: a[2], hit: a[3], r0: hit ? Math.min(3.2, Math.max(.25, lead / hit)) : opt.speed || 1, r1: opt.after || 1.15, legs: opt.legs === undefined ? 1 : opt.legs, hold: opt.hold }; }
      else this.air = name === 'leap', this.act = { k, t: 0, end: k[k.length - 1].t, hit: LANDS[name], r0: hit && LANDS[name] ? LANDS[name] / hit : opt.speed || 1, r1: opt.after || 1, legs: 1, hold: k[k.length - 1].t >= 9 || opt.hold };
      if(opt.direct && hit){
        const cut=cuts[a?.[0]||name];
        if(cut){
          const [loaded,contact]=cut;
          this.act.t=loaded;
          this.act.hit=contact;
          this.act.r0=(contact-loaded)/hit;
          this.fade=1;
          // Never draw a streak between the previous pose and a new grip.
          this.trR.h.length=this.trL.h.length=0;
        }else if(k && LANDS[name]===k[0].t){
          // These already start on the attacking stroke. Avoid easing twice.
          this.fade=1;
        }
      }
    }
    stop() { if (this.act) { this.from.set(this.cur); this.fade = 0; this.fadeT = .18; this.act = null; this.name = ''; } }
    // Dyes the cloak, plume and trim in a class's colour; the darker shade tells two of a kind apart
    dye(hex, dark) { const c = new T.Color(hex), hi = Math.max(c.r, c.g, c.b), lo = Math.min(c.r, c.g, c.b), pale = 1 - (hi - lo) / hi, f = v => Math.pow(v / hi, 1.5) * (1 + pale * 1.6) * (dark ? .42 : 1.15); this.u.uT.value.set(f(c.r), f(c.g), f(c.b)); return this; }
    push(x, z, up = 0) { this.kickV.x += x; this.kickV.z += z; this.kickV.y += up; } // knock the upper body; it springs back
    ground(dt) { // legs and stance: a blend of standing, walking and sidestepping that follows the real speed
      const o = this.legs, k = 1 - Math.exp(-dt * 10); this.v.lerp(this.vel, k); const vx = this.v.x, vz = this.v.z, sp = Math.hypot(vx, vz), base = this.ready, c = this.clock; o.set(base);
      if (this.mode === 'walk') {
        // Compensate for stride length. Shorter legs take quicker steps.
        const stride=this.root.scale.x*(this.L.th+this.L.sh)/.92;
        this.gait += dt / (1.23*Math.max(.65,Math.sqrt(stride))); this.walk = this.gait * Math.PI * 2;
        sample(o, SHIELD.stride, this.gait * 1.23, true);
        if (this.grip || this.off || ['a','d'].includes(this.main?.slot)) {
          mix(o,o,this.carry,this.grip ? .93 : .77,15,35);
          o[26]+=.022*Math.cos(this.walk*2-.5);
        }
        return o;
      }
      const w = Math.min(1, sp / 1.1); if (w > .02) { const ax = Math.abs(vx), az = Math.abs(vz), side = vx > 0 ? 'left' : 'right', fwd = vz > 0 ? (vz > 2.6 ? 'run' : 'walk') : 'back', q = ax / (ax + az + .001), step = GAIT[side] * q + GAIT[fwd] * (1 - q); this.gait += dt * sp / step; this.walk = this.gait * Math.PI * 2;
        sample(sampleA, this.clips[fwd], this.gait * BAKED[fwd].d, true); sample(sampleB, this.clips[side], this.gait * BAKED[side].d, true); mix(sampleA, sampleA, sampleB, q); // legs from the walk, arms mostly from the fighting stance
        const crouch = this.hero ? .02 : -.12; sampleA[1] += crouch; sampleA[36] -= crouch; sampleA[45] -= crouch; mix(o, base, sampleA, w, 0, 7); mix(sampleB, base, sampleA, w * .3, 7, 35); o.set(sampleB.subarray(7, 35), 7); mix(sampleB, base, sampleA, w, 35, NP); o.set(sampleB.subarray(35), 35); }
      const tempo=this.race==='horned'?.76:this.race==='gnome'?1.23:this.race==='undead'?.86:1;
      const b=Math.sin(c*2.03*tempo), idle=(1-w), rock=Math.sin(c*.98*tempo)*idle;
      // Keep the feet planted while the hips shift and the chest inhales.
      const dy=.008*b, dx=.019*rock;
      o[1]+=dy; o[36]-=dy; o[45]-=dy;
      o[0]+=dx; o[35]-=dx; o[44]-=dx;
      o[16]+=.015*b; o[26]+=.019*Math.sin(c*2.03-.61);
      if (idle>.01) {
        // Lead the glance with the head. Let the chest follow a beat later.
        const beat=(c*tempo)%8, step=T.MathUtils.smoothstep;
        const glance=phase=>step(phase,1,1.52)*(1-step(phase,1.95,2.64));
        const scan=this.act||this.stun||this.guarding||WI.stage?.calm ? 0 : idle;
        const turn=scan*(this.off?.slot==='sd' ? 1 : -1);
        qa.setFromEuler(new T.Euler(-.016*b*idle,.032*rock+.085*turn*glance(beat-.16),.015*rock));
        qb.fromArray(o,7).multiply(qa).toArray(o,7);
        qa.setFromEuler(new T.Euler(.017*b*idle+.065*scan*glance(beat),.054*Math.sin(c*.81)*idle+.32*turn*glance(beat),-.01*rock));
        qb.fromArray(o,11).multiply(qa).toArray(o,11);
      }
      return o; }
    update(dt,groundAt) {
      this.u.uFloor.value=this.root.position.y;
      this.blinkIn=(this.blinkIn??3)-dt;
      if(this.blinkIn<0) this.blinkIn=3.8+1.5*Math.sin(this.clock*1.32);
      this.u.uBlink.value=this.blinkIn<.19 ? Math.sin(this.blinkIn*Math.PI/.19)**2 : 0;
      this.clock += dt; const want = this.tgt, s = this.kind; want.set(this.ground(dt)); const ease = 1 - Math.exp(-dt * 14), moving = Math.min(1, Math.hypot(this.v.x, this.v.z) / 1.1);
      this.guardK += ((this.guarding && !this.act ? 1 : 0) - this.guardK) * ease; if (this.guardK > .01 && this.hero) mix(want, want, KEYED.hero.block[0].p, this.guardK, 7, 35);
      this.stunK += ((this.stun ? 1 : 0) - this.stunK) * ease; if (this.stunK > .01) { const st = KEYED[s].stunned || KEYED[s].stag; mix(want, want, st[Math.min(1, st.length - 1)].p || st[0].p, this.stunK); const q = qa.setFromEuler(new T.Euler(.1 * Math.sin(this.clock * 3.1), .16 * Math.sin(this.clock * 2.3), .16 * Math.cos(this.clock * 2.3))); qb.fromArray(want, 11).premultiply(q).toArray(want, 11); }
      const a = this.act;
      if (a) {
        // Only the portion of the frame before contact uses the windup rate.
        if(a.t<a.hit && a.r0>0){
          const windup=(a.hit-a.t)/a.r0;
          a.t=dt>=windup ? a.hit+(dt-windup)*a.r1 : a.t+dt*a.r0;
        }else a.t+=dt*(a.hit===undefined ? a.r0 : a.r1);
        if (a.t >= a.end && !a.hold) { this.from.set(this.cur); this.fade = 0; this.fadeT = .22; this.act = null; this.name = ''; } else { let p;
          if (a.c) p = sample(sampleA, a.c, Math.min(a.t, a.end)); else { let i = 0; while (i < a.k.length - 1 && a.t > a.k[i].t) i++; const K = a.k[i], P = i ? a.k[i - 1] : { t: 0, p: this.from }; let u = Math.min(1, Math.max(0, (a.t - P.t) / Math.max(.001, K.t - P.t))); u = K.fast ? Math.min(1, u * u * (1.6 - .6 * u)) : u * u * (3 - 2 * u); p = mix(sampleA, P.p || want, K.p || want, u); }
          const lower = a.legs * (1 - moving * (a.hold ? 0 : .9)); mix(sampleB, want, p, lower, 0, 7); want.set(sampleB.subarray(0, 7)); mix(sampleB, want, p, lower, 35, NP); want.set(sampleB.subarray(35), 35); mix(sampleB, want, p, 1, 7, 35); want.set(sampleB.subarray(7, 35), 7); } }
      if(this.name==='die' && a){
        this.trR.on=this.trL.on=0;
        const settle=T.MathUtils.smoothstep(a.t,this.hero ? .35:.75,this.hero ? .95:1.16);
        qa.setFromEuler(new T.Euler(.09*settle,0,(this.hero ? .15:-.13)*settle));
        qb.fromArray(want,11).multiply(qa).toArray(want,11);
      }
      if (this.fade < 1) { this.fade = Math.min(1, this.fade + dt / this.fadeT); const u = this.fade; mix(this.cur, this.from, want, u * u * (3 - 2 * u)); } else this.cur.set(want);
      this.kickV.addScaledVector(this.kick, -dt * 210); this.kickV.multiplyScalar(Math.exp(-dt * 13)); this.kick.addScaledVector(this.kickV, dt); this.kick.clampLength(0, .55);
      if(this.riding){
        this.cur.set([0,.95,0],0);
        for(const side of [1,-1]){
          this.cur.set([side*.4,-.58,.14,side*.62,-.16,.77,0,-.28,.96],side>0?35:44);
          this.cur.set([-side*.05,-.56,.64,side*.4,-.69,.25],side>0?15:25);
        }
      }
      const resting=!this.act&&!this.riding&&this.mode!=='walk'&&this.v.lengthSq()<.01;
      this.restWeight+=((resting?1:0)-this.restWeight)*(1-Math.exp(-dt*(resting?10:28)));
      this.solve(groundAt);
      this.dis += (this.disTo - this.dis) * Math.min(1, dt * 5); this.u.uD.value = this.dis < .01 ? 0 : this.dis; const vis = !!this.demo && this.dis < .97; this.body.visible = this.B.head.visible = vis; this.cape.mesh.visible = vis && this.cloaked; if (this.B.eyes) this.B.eyes.opacity = this.dis > .4 ? 0 : 1;
      this.flash.multiplyScalar(Math.exp(-dt * 11)); this.u.uF.value.copy(this.flash);
      this.root.updateMatrixWorld(true); if (this.cloaked) this.cape.update(dt, this.B.chest, this.root, this.clock, this.gust);
      if (!vis || !this.off?.mel) this.trL.on=0; if (!vis || !this.main?.mel) this.trR.on=0;
      const bl = this.tipHeight, tb = V(0, .2, 0).applyMatrix4(this.B.wR.matrixWorld), tt = V(0, bl, 0).applyMatrix4(this.B.wR.matrixWorld); this.trR.update(dt, tb, tt); this.tip = tt;
      if (!this.hero) this.trL.update(dt, V(0, .1, 0).applyMatrix4(this.B.wL.matrixWorld), V(0, .5, 0).applyMatrix4(this.B.wL.matrixWorld)); }
    solve(groundAt) {
      const c = this.cur, L = this.L, B = this.B, leg = L.th + L.sh, arm = L.ua + L.fa, Qp = new T.Quaternion().fromArray(c, 3), Q = new T.Quaternion().fromArray(c, 7), Qh = new T.Quaternion().fromArray(c, 11);
      const kq = qa.setFromEuler(new T.Euler(this.kick.z, this.kick.y, -this.kick.x)).clone(); Q.premultiply(kq); Qh.premultiply(kq);
      const far = this.free ? 9 : .34, cl = v => Math.max(-far, Math.min(far, v)), hip = V(cl(c[0] * leg), (c[1] - .08) * leg + ANKLE + .04, cl(c[2] * leg)); if (!this.free && hip.y > 1.0) hip.y = 1.0 + (hip.y - 1.0) * .4;
      // keep the lowest foot on the ground
      const hj = s => V(s * .1, -.04, 0).applyQuaternion(Qp).add(hip), low = Math.min(hj(1).y + c[36] * leg, hj(-1).y + c[45] * leg); if (low < ANKLE) hip.y += ANKLE - low; else if (!this.air) hip.y -= Math.min(low - ANKLE, .12);
      const set = (o, p, y, zh) => { o.position.copy(p); o.quaternion.copy(basis(y.normalize(), zh)); };
      // Transfer the weight onto the lead boot during a road strike.
      // Lower the pelvis before solving both legs to keep knees bent.
      const plant=this.plant||0;
      if(plant)hip.lerp(V(.025*leg,ANKLE+.825*leg,.04*leg),plant);
      B.pelvis.position.copy(hip); B.pelvis.quaternion.copy(Qp); B.chest.position.copy(hip); B.chest.quaternion.copy(Q); const cp = v => v.applyQuaternion(Q).add(hip);
      B.head.position.copy(cp(V(0, L.hy, 0))); B.head.quaternion.copy(Qh);
      const limb = (A, t, hint, l1, l2, up, low, zh) => { const d = t.sub(A); let D = d.length(); const mx = (l1 + l2) * .997; if (D > mx) D = mx; D = Math.max(D, Math.abs(l1 - l2) + .02); const n = d.normalize(), a = Math.max(-1, Math.min(1, (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D))), h = hint.addScaledVector(n, -hint.dot(n)); if (h.lengthSq() < 1e-5) h.set(0, -.3, .1); h.normalize();
        const e = A.clone().addScaledVector(n, a * l1).addScaledVector(h, Math.sqrt(1 - a * a) * l1), end = A.clone().addScaledVector(n, D); set(up, A, A.clone().sub(e), zh || h); set(low, e, e.clone().sub(end), zh || h); return end; };
      const right=cp(V(-L.sx,L.sy,0)), left=cp(V(L.sx,L.sy,0));
      const wrist=cp(V(c[25]*arm-L.sx,c[26]*arm+L.sy,c[27]*arm));
      const rotation=B.wR.quaternion.fromArray(c,31).premultiply(Q).normalize();
      const draw=B.nock&&this.name==='throw'&&this.act
        ? .24*T.MathUtils.smoothstep(this.act.t,0,.17)*(1-T.MathUtils.smoothstep(this.act.t,.255,.29)):0;
      // A staff plants beside the caster at rest. Release it smoothly on
      // the first step or cast, keeping the free hand available for spells.
      const staff=this.main?.slot==='T';
      let footHeight;
      if(staff){
        const weight=this.restWeight;
        wrist.lerp(V(-L.sx-.215,L.staffLength+.022,.31),weight);
        rotation.slerp(new T.Quaternion(),weight);
        if(!this.act&&!this.riding){
          // Transform the ferrule into the same terrain frame as the feet.
          // The shaft's end band extends 22 mm below the wooden core.
          const tip=V(0,-L.staffLength-.022,0).applyQuaternion(rotation);
          const sample=wrist.clone().add(tip).multiply(this.root.scale)
            .applyQuaternion(this.root.quaternion).add(this.root.position);
          const ground=groundAt?groundAt(sample.x,sample.z):this.root.position.y;
          footHeight=(ground-this.root.position.y)/this.root.scale.y-tip.y;
          wrist.y=Math.max(footHeight,T.MathUtils.lerp(wrist.y,footHeight,weight));
          if(weight>.999){
            // Constrain reach along the shaft. Clamping radially toward
            // the shoulder would move the sampled point on steep slopes.
            const dx=wrist.x-right.x,dz=wrist.z-right.z;
            const rise=Math.sqrt(Math.max(0,(arm*.995)**2-dx*dx-dz*dz));
            wrist.y=T.MathUtils.clamp(wrist.y,right.y-rise,right.y+rise);
          }
        }
      }
      const offset=staff?null:this.grip?.clone();
      if(offset){
        offset.z-=draw;
        offset.applyQuaternion(rotation);
      }
      if (offset) {
        const front=V(0,0,1).applyQuaternion(Q);
        const clearance=Math.max(0,.262-Math.min(0,offset.dot(front))-wrist.clone().sub(right).dot(front));
        wrist.addScaledVector(front,clearance);
        hold(wrist,right,left,offset,arm*.985);
      }
      for (const s of [1, -1]) { const k = s > 0 ? 'L' : 'R', at = s > 0 ? 15 : 25, lt = s > 0 ? 35 : 44, j = hj(s);
        const ank = V(c[lt], c[lt + 1], c[lt + 2]).multiplyScalar(leg).add(j);
        if(plant)ank.lerp(V(s*.18*leg,ANKLE,(s>0?.32:-.39)*leg),plant);
        if (ank.y < ANKLE) ank.y = ANKLE; const foot = limb(j, ank, V(c[lt + 3], c[lt + 4], c[lt + 5]).add(V(s * .02, 0, .06)), L.th, L.sh, B['t' + k], B['s' + k]);
        const pitch = Math.asin(Math.max(-1, Math.min(1, -c[lt + 7]))) - REST, yaw = Math.atan2(c[lt + 6], c[lt + 8]); const o = B['o' + k]; o.position.copy(foot); o.quaternion.setFromEuler(new T.Euler(foot.y < ANKLE + .03 ? Math.max(0, Math.min(.25, pitch)) : pitch, yaw, 0, 'YXZ'));
        if (foot.y < ANKLE + .1 && pitch > .1) o.position.y += Math.sin(Math.min(.7, pitch)) * .1; // roll over the toes
        const sj=s>0 ? left : right;
        const target=s<0 ? wrist.clone() : offset ? wrist.clone().add(offset) :
          cp(V(c[at]*arm+L.sx,c[at+1]*arm+L.sy,c[at+2]*arm));
        // Apply the same lateral limits to both hands after torso rotation.
        // Preserve authored attacks and the shared two-hand reach solution.
        const item=s>0?this.off:this.main;
        const carry=!offset&&!staff&&item?.mel&&!this.riding?this.restWeight:0;
        if(carry){
          const side=s*(target.x-hip.x);
          target.x+=s*carry*(T.MathUtils.clamp(side,L.sx+.055,L.sx+.26*arm)-side);
        }
        const elbow=V(c[at+3],c[at+4],c[at+5]).add(V(s*.05,-.05,-.04));
        if(offset) elbow.lerp(V(s*.49,-.48,-.36),.72);
        const hand=limb(sj,target,elbow.applyQuaternion(Q),L.ua,L.fa,B['u'+k],B['f'+k],V(0,0,1).applyQuaternion(Q));
        const held=B['w'+k]; held.position.copy(hand);
        if (s>0) {
          held.quaternion.fromArray(c,21).premultiply(Q);
          if (this.off?.slot==='sd') {
            if(!this.hero) held.quaternion.copy(Q);
            held.position.add(V(0,0,.091).applyQuaternion(held.quaternion));
          } else if (this.hero && this.off?.mel) held.quaternion.multiply(qa.setFromAxisAngle(V(1,0,0),Math.PI*.5));
        }
        if(carry){
          const axis=V(0,1,0).applyQuaternion(held.quaternion);
          const length=tips[item.slot]||.7;
          const limit=T.MathUtils.clamp(.26*arm/length,.12,.42);
          const aim=axis.clone();
          const lateral=s*T.MathUtils.clamp(s*axis.x,-.055,limit);
          aim.x=0;
          if(aim.lengthSq()<1e-6)aim.z=1;
          aim.setLength(Math.sqrt(1-lateral*lateral));
          aim.x=lateral;
          if(aim.lengthSq()>.01){
            const delta=new T.Quaternion().setFromUnitVectors(axis,aim.normalize());
            held.quaternion.premultiply(new T.Quaternion().slerp(delta,carry));
          }
        }
        // On steep banks the arm can reach its limit. Let the staff slide
        // through the closed hand instead of stretching the skeleton.
        if(s<0&&footHeight!==undefined&&this.restWeight>.999)
          held.position.y=footHeight;
        const fist=B['hand'+k];
        fist.position.copy(hand);
        if(s>0&&offset)fist.quaternion.copy(rotation);
        else if(s>0?this.off:this.main)fist.quaternion.copy(held.quaternion);
        else fist.quaternion.copy(B['f'+k].quaternion).multiply(qa.setFromAxisAngle(V(0,0,1),-s*Math.PI/2));
      }
      if(B.nock){
        B.nock.quaternion.copy(rotation);
        B.nock.position.set(0,0,-draw).applyQuaternion(rotation).add(B.wR.position);
      }
      if(B.drape){
        const pull=B.fR.position.clone().sub(right).applyQuaternion(Q.clone().invert());
        pull.set(Math.min(0,pull.x+.082)*.82-.022, Math.max(0,pull.y+.281)*.65, pull.z*.48);
        B.drape.quaternion.copy(Q); B.drape.position.copy(cp(pull));
      }
    }
    at(part, off = [0, 0, 0]) { return V(...off).applyMatrix4(this.B[part].matrixWorld); }
  }
  window.Fighter = Fighter; Fighter.actorSurface = actorSurface; Fighter.ACT = ACT; Fighter.KEYED = KEYED; Fighter.BAKED = BAKED;
})();
