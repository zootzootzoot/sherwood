// Everything a fighter wears for a while: animal shapes, ice, roots, bubbles, stars round the head, the slow burn of a spell, and the beast or demon at their side.
// It looks only at what the rules report (form, cc, auras), so it draws the same thing for your own fight and for one a server sends.
(function () {
  if (!window.THREE || !window.Creature) return;
  const T = THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a);
  const SHELL = { bubble: [1.5, 1.15, .45, 1.1], knightbulwark: [1.4, 1.1, .5, .8], wordwarding: [1, .95, .7, .5], barrier: [.35, .85, 1.4, .7], manaward: [.9, .35, 1.2, .55], offeringx: [.55, .2, 1.1, .6], wardshadow: [.5, .2, .9, .45], wardfrost: [.35, .85, 1.4, .4], wardfire: [1.4, .5, .15, .4], shadowpot: [.5, .2, .9, .45], frostpot: [.35, .85, 1.4, .45], firepot: [1.4, .5, .15, .45], naturepot: [.35, 1.1, .3, .45], firemirror: [1.6, .5, .15, .6], frostmirror: [.35, .85, 1.5, .6], shadowmirror: [.7, .25, 1.2, .6], wardingblessing: [1.2, 1, .6, .7], lip: [1.2, 1.1, .8, .6], ground: [.4, .9, 1.3, .35], freedom: [1.2, 1, .5, .18] };
  const SHAPE = { sheep: ['sheep', '#e9e4da', 1], cat: ['cat', '#4b3f66', 1.12], travel: ['stag', '#c79b52', 1.05], bear: ['bear', '#5b4a3c', 1.22], wolf: ['wolf', '#9fc8d8', 1.15], owlform: ['owlbear', '#6f6aa8', 1] };
  const PET = { wolf: ['wolf', '#8e806f', .93], cat: ['cat', '#a9824f', .82], bear: ['bear', '#63432f', .94], spellhound: ['felhound', '#7a2a2a', .74], succubus: ['demon', '#a85a78', .78], voidguard: ['ghost', '#4a3a9a', 1], imp: ['imp', '#b0582a', 1] };
  const COL = { fire: [1.2, .45, .12], frost: [.4, .85, 1.3], shadow: [.55, .22, .95], holy: [1.3, 1.05, .5], nature: [.35, 1.05, .28], arcane: [1.05, .4, 1.1], physical: [.34, .012, .02] };
  const fresnel = () => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { c: { value: V() }, k: { value: 0 }, t: { value: 0 }, hit: { value: 0 } },
    vertexShader: 'varying vec3 n,p,v;void main(){n=normalize(normalMatrix*normal);p=position;vec4 m=modelViewMatrix*vec4(position,1.);v=normalize(-m.xyz);gl_Position=projectionMatrix*m;}',
    fragmentShader: 'varying vec3 n,p,v;uniform vec3 c;uniform float k,t,hit;void main(){float f=pow(1.-abs(dot(normalize(n),v)),2.6),w=.5+.5*sin(p.y*7.-t*2.2+sin(p.x*5.+t)*1.6);gl_FragColor=vec4(c*k*(f*(.75+.5*w)+.035*w+hit*(.25+f)),1.);}' });

  class Wear {
    constructor(scene, near) { this.near = near ? .5 : 1; // your own shell is right in front of the camera, so it stays faint
      this.scene = scene; this.beasts = {}; this.pets = {}; this.now = null; this.t = Math.random() * 9; this.tick = 0; this.k = 0; this.hitK = 0; this.col = V(1, 1, 1); const add = o => { o.visible = false; o.frustumCulled = false; scene.add(o); return o; };
      this.shell = add(new T.Mesh(new T.IcosahedronGeometry(1, 4), fresnel())); this.shell.renderOrder = 7;
      const g = new T.IcosahedronGeometry(1, 1), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const h = Math.sin(Math.round(a.getX(i) * 40) * 3.1 + Math.round(a.getY(i) * 40) * 1.7 + Math.round(a.getZ(i) * 40) * 2.3); a.setXYZ(i, a.getX(i) * (.58 + h * .06), a.getY(i) * 1.02 + .92, a.getZ(i) * (.56 + h * .05)); } g.computeVertexNormals();
      this.ice = add(new T.Mesh(g, new T.MeshStandardMaterial({ color: 0x9fdcff, emissive: 0x123a52, emissiveIntensity: .8, roughness: .12, metalness: .1, flatShading: true, transparent: true, opacity: .62, depthWrite: false }))); this.ice.renderOrder = 6;
      const spikes = []; for (let i = 0; i < 11; i++) { const c = new T.ConeGeometry(rnd(.06, .11), rnd(.35, .75), 5).translate(0, .24, 0).toNonIndexed(), q = i / 11 * 6.283 + rnd(-.2, .2); c.applyMatrix4(new T.Matrix4().makeRotationZ(-.42)).applyMatrix4(new T.Matrix4().makeRotationY(q)).translate(Math.cos(q) * .33, -.03, -Math.sin(q) * .33); spikes.push(c); } this.frost = add(new T.Mesh(this.join(spikes), this.ice.material.clone())); this.frost.material.opacity = .85;
      const vines = []; for (let i = 0; i < 6; i++) { const p = [], q = i * 1.047; for (let j = 0; j <= 9; j++) { const u = j / 9, w = q + u * 3.6, r = .5 - u * .27; p.push(V(Math.cos(w) * r, -.05 + u * (.62 + (i % 3) * .16), Math.sin(w) * r)); } vines.push(new T.TubeGeometry(new T.CatmullRomCurve3(p), 26, .032 - (i % 2) * .008, 5).toNonIndexed()); for (const j of [3, 5, 7]) vines.push(new T.ConeGeometry(.022, .12, 4).toNonIndexed().rotateZ(1.2 * (j % 2 ? 1 : -1)).translate(p[j].x * 1.12, p[j].y, p[j].z * 1.12)); }
      this.vines = add(new T.Mesh(this.join(vines), new T.MeshStandardMaterial({ color: 0x3d4a1f, roughness: .85, emissive: 0x0c1a04 }))); this.vines.castShadow = true; this.grow = 0;
    }
    join(list) { const n = list.reduce((s, g) => s + g.attributes.position.count, 0), p = new Float32Array(n * 3), q = new Float32Array(n * 3); let i = 0; for (const g of list) { p.set(g.attributes.position.array, i); q.set(g.attributes.normal.array, i); i += g.attributes.position.count * 3; g.dispose(); } const o = new T.BufferGeometry(); o.setAttribute('position', new T.BufferAttribute(p, 3)); o.setAttribute('normal', new T.BufferAttribute(q, 3)); o.computeVertexNormals(); return o; }
    beast(kind) { if (this.beasts[kind]) return this.beasts[kind]; const [k, c, z] = SHAPE[kind], b = this.beasts[kind] = new Creature(k, c, this.scene, { size: z }); b.dis = b.disTo = 0; b.root.visible = false; return b; }
    static shape(v, cls) { return v.cc && v.cc.kind === 'turnsheep' ? 'sheep' : v.auras.some(a => a.id === 'wolf') ? 'wolf' : v.form === 'stealth' ? cls === 'druid' ? 'cat' : null : SHAPE[v.form] ? v.form : null; }
    act(what) { if (this.now) this.now.act(what); }
    // the companion: kind is a key of PET. It stands at its owner's side, or bites the enemy.
    pet(kind) { this.petKind = PET[kind] ? kind : null; for (const k in this.pets) this.pets[k].root.visible = false; if (this.petKind && !this.pets[kind]) { const [k, c, z] = PET[kind]; this.pets[kind] = new Creature(k, c, this.scene, { size: z, companion: true }); } this.petAt = null; }
    update(dt, f, v, cls, FX, foePos, petOn) {
      const t = this.t += dt, p = f.root.position, yaw = f.root.rotation.y, au = {}; for (const a of v.auras) au[a.id] = a; const hid = f.dis;
      // shape
      const want = Wear.shape(v, cls); if (want !== this.kind) { const old = this.now; this.kind = want; this.now = want ? this.beast(want) : null; if (old) old.root.visible = false; if (hid < .9) { for (let i = 0; i < 22; i++) FX.add(p.x + rnd(-.4, .4), p.y + rnd(.1, 1.5), p.z + rnd(-.4, .4), rnd(-1, 1), rnd(0, 1), rnd(-1, 1), { l: rnd(.4, .9), c: want === 'sheep' ? [.5, .4, .55] : [.12, .2, .13], s: rnd(.4, .8), a: .4, gr: 1.5, dr: 2 }); } }
      const b = this.now; if (b) { f.body.visible = f.B.head.visible = f.cape.mesh.visible = false; if (f.B.eyes) f.B.eyes.opacity = 0; f.trR.on = f.trL.on = 0; const sp = Math.hypot(f.vel.x, f.vel.z); b.root.position.copy(p); b.root.rotation.y = yaw + (this.kind === 'sheep' ? Math.sin(t * .8) * .8 : 0); b.walk = sp > .6 || this.kind === 'sheep' && Math.sin(t * .8) > .3 ? 1 : 0; b.t += dt * Math.min(1.2, sp * .16); b.mat.userData.uF.value.max(f.flash); b.dis = b.disTo = hid; b.update(dt); if (this.kind === 'sheep') { b.root.position.y += Math.max(0, Math.sin(t * 5)) * .05 * b.walk; } b.root.visible = hid < .97; }
      // the shell that takes the blows
      let s = null; for (const id in SHELL) if (au[id]) { s = SHELL[id]; break; } if (s) this.col.set(s[0], s[1], s[2]); this.k += ((s && hid < .5 ? s[3] : 0) - this.k) * Math.min(1, dt * 9); this.hitK *= Math.exp(-dt * 7); const m = this.shell; m.visible = this.k > .02; if (m.visible) { const h = b ? b.h * .72 : 1.12; m.position.set(p.x, p.y + (b ? b.h * .5 : .95), p.z); m.scale.set(b ? 1.05 : .74, h, b ? 1.05 : .74).multiplyScalar((this.near < 1 ? .9 : 1) + .015 * Math.sin(t * 3) + this.hitK * .05); const u = m.material.uniforms; u.c.value.copy(this.col); u.k.value = this.k * this.near; u.t.value = t; u.hit.value = this.hitK; }
      // ice and roots
      const solid = !!(au.encaseice || v.cc && v.cc.kind === 'incap' && v.cc.id === 'trap'); this.ice.visible = solid; if (solid) { this.ice.position.copy(p); this.ice.rotation.y = yaw; } f.held = solid;
      const rt = v.auras.find(a => a.kind === 'root'), cold = rt && /ringfrost|bittercold/.test(rt.id), net = rt && /netlauncher|betterhamstring|answeringblow|leap/.test(rt.id); this.grow += ((rt && !net ? 1 : 0) - this.grow) * Math.min(1, dt * 10); this.frost.visible = this.grow > .03 && !!(cold || this.cold); this.vines.visible = this.grow > .03 && !this.frost.visible; if (rt) this.cold = cold; for (const o of [this.frost, this.vines]) if (o.visible) { o.position.copy(p); o.scale.set(b ? 1.5 : 1, this.grow, b ? 1.5 : 1); }
      // small things that drift off them, a few times a second
      this.tick += dt; if (this.tick > .07 && hid < .6) { this.tick = 0; const top = p.y + (b ? b.h * 1.05 : 1.78), cc = v.cc && v.cc.kind, puff = (x, y, z, o, vy = .5) => FX.add(p.x + x, y, p.z + z, 0, vy, 0, o);
        if (cc === 'stun' || cc === 'blind') for (let i = 0; i < 3; i++) { const q = t * 4.2 + i * 2.094; puff(Math.cos(q) * .3, top + .05 + Math.sin(t * 3 + i) * .03, Math.sin(q) * .3, { l: .24, c: [1.5, 1.15, .35], s: .075, glow: 2 }, 0); }
        if (cc === 'blind') puff(rnd(-.15, .15), top - .15, rnd(-.15, .15), { l: .7, c: [.2, .19, .16], s: .4, a: .4, gr: .8 }, .1);
        if (cc === 'fear') for (let i = 0; i < 2; i++) puff(rnd(-.35, .35), p.y + rnd(.5, 1.8), rnd(-.35, .35), { l: rnd(.5, .9), c: [.05, .015, .08], s: rnd(.25, .5), a: .55, gr: .7 }, rnd(.3, 1)), puff(rnd(-.2, .2), top + rnd(-.1, .2), rnd(-.2, .2), { l: .4, c: [.7, .2, 1.1], s: .06, glow: 1.5 }, .6);
        if (cc === 'charm') puff(rnd(-.3, .3), top, rnd(-.3, .3), { l: .9, c: [1.3, .3, .7], s: .09, glow: 1.4 }, .4); if (cc === 'sleep') puff(.12, top, 0, { l: 1.1, c: [.4, .6, 1.1], s: .08, glow: 1 }, .35);
        if (v.auras.some(a => a.kind === 'silence')) puff(Math.cos(t * 7) * .2, top - .12, Math.sin(t * 7) * .2, { l: .35, c: [.8, .4, 1.1], s: .06, glow: 1.2 }, 0);
        const dots = v.auras.filter(a => a.bad && a.kind === 'dot' || a.bad && Combat.A[a.id] && Combat.A[a.id].dot); if (dots.length && Math.random() < .3 + dots.length * .12) { const a = dots[Math.random() * dots.length | 0], sch = (Combat.A[a.id] || {}).school || 'physical', c = COL[sch]; if (sch === 'physical') FX.add(p.x + rnd(-.18, .18), p.y + rnd(.6, 1.2), p.z + rnd(-.18, .18), rnd(-.2, .2), 0, rnd(-.2, .2), { l: .6, c: [.16, .006, .01], s: .05, g: 6, a: .9 }); else puff(rnd(-.25, .25), p.y + rnd(.2, 1.4), rnd(-.25, .25), { l: rnd(.4, .9), c, s: rnd(.05, .11), glow: 1.3, w: 1 }, rnd(.3, .9)); }
        const up = v.auras.find(a => { const x = (Combat.A[a.id] || {}).buff; return x && (x.out > 1 || x.outPhys > 1.12 || x.outMagic > 1 || x.haste > 1.2 || x.crit >= .3); }); if (up) { const q = rnd(0, 6.283); puff(Math.cos(q) * .4, p.y + .1, Math.sin(q) * .4, { l: .7, c: COL[(Combat.A[up.id] || {}).school === 'physical' ? 'fire' : (Combat.A[up.id] || {}).school] || COL.fire, s: .07, glow: 1.6 }, 2); }
        const spd = v.auras.some(a => ((Combat.A[a.id] || {}).buff || {}).spd > 1.2); if (spd && Math.hypot(f.vel.x, f.vel.z) > 2) puff(rnd(-.2, .2), p.y + .1, rnd(-.2, .2), { l: .6, c: [.3, .33, .3], s: .35, a: .3, gr: 1 }, .2); }
      // the companion
      const P = this.petKind && this.pets[this.petKind]; if (P) { const on = petOn && hid < .5, sx = Math.cos(yaw), sz = -Math.sin(yaw), home = V(p.x - sx * 1.25 - Math.sin(yaw) * .3, 0, p.z - sz * 1.25 - Math.cos(yaw) * .3); let to = home; if (foePos && this.bite > 0) { const d = V(foePos.x - p.x, 0, foePos.z - p.z).normalize(); const q = this.near < 1 ? 1.2 : -1.25, w = this.near < 1 ? .4 : 1; to = V(foePos.x - d.x * w + d.z * q, 0, foePos.z - d.z * w - d.x * q); } this.bite = Math.max(0, (this.bite || 0) - dt); if (!this.petAt) this.petAt = home.clone();
        // Follow even sub-frame gaps. A distance dead zone makes slow travel
        // alternate between standing still and catching up in a single frame.
        const d = to.sub(this.petAt), l = d.length();
        const step = Math.min(l * (1 - Math.exp(-14 * dt)), dt * Math.min(20, 8 + Math.max(0, l - 6) * 3));
        if (l > 0) this.petAt.addScaledVector(d, step / l);
        if (dt > 0) P.walk = step / dt > (P.walk ? .15 : .35) ? 1 : 0;
        P.root.position.set(this.petAt.x, p.y, this.petAt.z);
        const face = foePos && (this.bite > 0 || l < .5)
          ? Math.atan2(foePos.x - this.petAt.x, foePos.z - this.petAt.z)
          : P.walk ? Math.atan2(d.x, d.z) : yaw;
        const turn = face - P.root.rotation.y;
        P.root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-8 * dt));
        P.disTo = on ? 0 : 1;
        P.update(dt);
      }
    }
    snap() { this.bite = 3; const P = this.petKind && this.pets[this.petKind]; if (P) P.act('hit'); }
    // everything visible once, so nothing has to be compiled in the middle of a fight
    warm(on) { for (const o of [this.shell, this.ice, this.frost, this.vines]) o.visible = on; this.shell.material.uniforms.k.value = 0; if (on) { this.beast('sheep').root.visible = true; } else { this.beasts.sheep.root.visible = false; } }
    clear() { for (const o of [this.shell, this.ice, this.frost, this.vines]) o.visible = false; for (const k in this.beasts) this.beasts[k].root.visible = false; for (const k in this.pets) this.pets[k].root.visible = false; this.now = this.kind = null; this.k = this.grow = 0; this.petAt = null; this.bite = 0; }
  }
  window.Wear = Wear;
})();
