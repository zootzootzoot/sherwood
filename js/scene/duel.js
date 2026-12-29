// A fight between two players, played by hand in the living world. combat.js owns every rule. This file sends it your inputs, reads its log and draws.
// It borrows the world from stage.js for as long as the fight lasts, and plugs into G.fights.open(spec) (see fights.js for the spec and the result).
{
const G = globalThis.WI, S = G.stage, K = globalThis.Combat; if (S && S.on && S.lend && K && globalThis.Slots && globalThis.Wear) {
const T = THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), YD = 1.12, plain = G.fights.open; // YD: the rules count in yards, the picture in metres
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, rnd = (a, b) => a + Math.random() * (b - a), esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c]);
const snd = (...a) => { if (S.sound) Sound.play(...a); }, heat = v => Sound.heat(S.sound ? v : 0);

// ---------- what has been explained on this device, and the screen where you choose your buttons ----------
const mem = k => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (x) { return {}; } }, keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (x) {} }, know = mem('sherwood.taught');
G.fights.choose = c => new Promise(done => Slots.open(Loadout.fit(c.plan, c.cls, c.spec, c.race), L => { G.ui.order('plan', {rotation:L}).catch(x => G.ui.toast(x.message)).then(() => { if (G.ui.paint) G.ui.paint(1); done(L); }); }));

// ---------- bodies ----------
const HEAVY = /warrior|paladin|shaman/, made = {};
// The two bodies know different moves, so each borrows the nearest one it has
const ALT = {hero:{kidney:'kick', leap:'leapchop', kneel:'stagger', gloat:'win', sin1:'slice', sin2:'diag', evis:'heroic', crouch:'guard'}, foe:{heroic:'chop', revenge:'slice', slam:'kick', leapchop:'leap', guard:'dodgeB', drink:'throw', raise:'throw', finish:'evis', win:'gloat', stagger:'stag'}};
const has = (f, n) => !!(Fighter.ACT[f.kind][n] || Fighter.KEYED[f.kind][n]), play = (f, n, t, o) => f.play(has(f, n) ? n : ALT[f.kind][n] || 'slice', t, o);
const body = (side, actor, scene) => { const kind = HEAVY.test(actor.cls) ? 'hero' : 'foe', key = side + kind; const f = made[key] || (made[key] = new Fighter(kind, scene)); f.dress(actor); if (side === 'me') f.u.uR.value.set(.34, .56, .66); else f.u.uR.value.set(.62, .3, .26); f.root.visible = true; f.stop(); f.stun = f.guarding = f.free = f.held = false; f.charm = null; f.mode = 'guard'; f.cape.first = true; f.u.uE.value.set(.42, .07, .5); return f; };

const HTML = `<div id="d-nums" aria-hidden="true"></div><div id="d-bars"><i></i><i></i></div>
<section id="d-foe" aria-label="Enemy"><div class="nm"><b><bdi id="d-name"></bdi></b><span id="d-lvl"></span></div><div class="bar"><i class="ghost"></i><i class="fill"></i></div><div class="auras" id="d-aurasB"></div><p id="d-cast"><b></b><i></i></p></section>
<p id="d-cc" role="status"><b></b><i></i></p><button type="button" id="d-run">Drop the bag and run</button><p id="d-call" role="status"></p><div id="d-stick" aria-hidden="true"><i></i></div>
<main id="d-pad" aria-label="Fight controls"><div id="d-row"></div><p id="d-thumb" aria-hidden="true">Drag to move</p>
<div id="d-ring"><button type="button" id="d-attack"><svg viewBox="0 0 24 24"><path></path></svg><span></span><em id="d-flow"></em></button></div>
<p id="d-why" role="status"></p><p id="d-own"><b></b><i></i></p><div class="auras" id="d-aurasA"></div><div id="d-mine"><div><div class="bar"><i class="ghost"></i><i class="fill"></i></div><div class="bar rage"><i class="fill"></i></div></div><b id="d-hp"></b></div></main>
<button type="button" id="d-snd" aria-label="Sound"><svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9Z"/><path class="w" d="M15.5 8.500a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button>`;

// Who decides the fight. Your own device does for enemies the game made up: this wraps its rules so a server can stand in the same place (see online).
const local = spec => {
  const [a, b] = G.fights.units(spec, true); a.ctl = 'live'; a.touched = 0; a.slots = a.slots.map(k => k && K.A[k].item && !a.bag[k] ? null : k); const F = K.start(a, b, spec.seed); let n = 0;
  return {F, dt:K.STEP, loop:a.loop, slots:a.slots, get t() { return F.t; }, get over() { return F.over; }, get how() { return F.how; }, view:s => { const v = K.view(F, s, {lean:true}); v.raw = F[s]; v.pet = !(F[s].petOff > F.t); return v; }, next() { K.step(F); return true; }, log() { const l = F.log.slice(n); n = F.log.length; return l; },
    press:k => K.press(F, 'a', k), move:(x, z) => K.move(F, 'a', x, z), flee:() => K.flee(F, 'a'), result:() => G.fights.result(F, spec)};
};
// A fight run by a server (docs/server.md, "Live fights"). It sends ten pictures a second, already in the shape of Combat.view(); this queues
// them for the screen, which draws in between. The screen always calls you 'a', whichever side the server gave you.
const remote = (o, send) => {
  const inbox = []; let now = o, end = null, log = [], sent = '0,0', at = 0, leave = null, shut = false;
  const kit = o.you.slots.map(s => s && s.id), mark = v => Object.assign(v, {pet:true}); mark(o.you); mark(o.foe);
  const M = {dt:.1, live:true, loop:(o.loop || ['attack']).map(k => ({do:k.do || k})), slots:kit, get t() { return now.at; }, over:null, how:null, view:s => s === 'a' ? now.you : now.foe,
    next() { if (!inbox.length) { if (end && !M.over) { M.over = end.result; M.how = end.how === 'escaped' ? 'escaped' : end.how; } return false; }
      do { now = inbox.shift(); mark(now.you); mark(now.foe); for (const e of now.log || []) log.push({...e, who:e.who === o.side ? 'a' : 'b'}); } while (inbox.length > 3); // after a hiccup, catch up at once
      return true; },
    log() { const l = log; log = []; return l; }, press:k => send({press:k}), flee:() => send({flee:true}),
    move(x, z) { const l = Math.max(1, Math.hypot(x, z)), m = [Math.round(x / l * 20) / 20, Math.round(z / l * 20) / 20], k = m.join(), t = performance.now(); if (k === sent || (t - at < 90 && k !== '0,0')) return; sent = k; at = t; send({move:m}); },
    result() { const r = end ? end.result : 'draw', gone = end && end.how === 'escaped'; return {win:r === 'win' && !gone, how:r === 'win' ? (gone ? 'fled' : 'win') : r === 'dropped' ? 'dropped' : r === 'draw' ? 'draw' : 'lose', hp:0, used:{}, secs:now.at}; },
    onclose(f) { if (shut) f(); else leave = f; }};
  return {M, picture(m) { inbox.push(m); }, end(m) { end = m; }, close() { shut = true; if (leave) leave(); }};
};
const live = (o, send) => {
  const c = G.ui && G.ui.c, h = c && c.trip && c.trip.hunted; let base = null; try { if (h && h.foe) base = G.road.spec(c); } catch (x) {}
  const who = (v, b) => ({id:'', lvl:c ? c.lvl : 1, spec:0, gear:{}, bag:{}, ...b, name:b && b.name || v.n, cls:v.cls, race:v.race, body:v.body||b?.body, appearance:v.appearance||b?.appearance, hp:v.hp, maxHp:b && b.maxHp || v.max}), R = remote(o, send);
  const spec = {seed:h ? Math.floor(h.until) >>> 0 : 1, kind:'ambush', place:'', look:'forest', hour:new Date().getHours(), ...base, first:o.foe.stealth ? 'foe' : 'me', me:{...who(o.you, base && base.me), spec:o.you.spec, pet:c && c.plan && c.plan.pet}, foe:who(o.foe, base && base.foe)};
  const over = open(spec, () => R.M); return {picture:R.picture, end:m => { R.end(m); return over; }, close:R.close};
};
const open = (spec, make = local) => S.manual ? plain(spec) : new Promise(done => {
  const root = document.createElement('div'); root.id = 'duel'; root.className = 'cine'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', `Fight against ${spec.foe.name}`); root.innerHTML = HTML; document.body.append(root); document.documentElement.classList.add('fighting');
  const $ = id => root.querySelector('#d-' + id), offs = [], on = (el, k, f, o) => { el.addEventListener(k, f, o); offs.push(() => el.removeEventListener(k, f, o)); };
  S.pause(true); const {scene, W, FX, post, R, z:roadZ, pace:LEVELS} = S.lend(true), U = post.U, cam = new T.PerspectiveCamera(50, 1, .05, 120);
  const me = body('me', spec.me, scene), foe = body('foe', spec.foe, scene); me.dis = me.disTo = 0; foe.dis = foe.disTo = 1; const wearA = made.wearA || (made.wearA = new Wear(scene, true)), wearB = made.wearB || (made.wearB = new Wear(scene)); me.dye(G.CLASSES[spec.me.cls].col); foe.dye(G.CLASSES[spec.foe.cls].col, spec.me.cls === spec.foe.cls);
  const wet = /forest|night|jungle|swamp|gloom/.test(spec.look) && spec.seed % 5 < 2, day = () => W.day; W.setLook(spec.look, S.hour == null ? spec.hour : S.hour, true); W.settle(roadZ, null); W.storm(wet ? 1 : 0); W.update(0, roadZ, cam, true);
  const site = W.amb; let wagon = false;

  // ---------- the rules ----------
  const M = make(spec); let A0 = M.view('a'), B0 = M.view('b'); // what the rules say about you and about them, after their last step
  const hidden = () => !!B0.stealth, first = {a:A0.stealth, b:B0.stealth}, scale = {a:spec.me.maxHp / A0.max, b:spec.foe.maxHp / B0.max}, amt = (n, side) => Math.max(1, Math.round(n * scale[side])), potion = M.slots.find(k => k && K.A[k].potion) || null;
  const BLANK = {auras:[], cc:null, form:null}; { const pet = s => s.cls === 'hunter' ? 'hunter' : s.cls === 'warlock' ? s.pet || (M.F ? M.F[s === spec.me ? 'a' : 'b'].petKind : 'felhunter') : null; wearA.pet(pet(spec.me)); wearB.pet(pet(spec.foe)); }
  const far = K.CLASS[spec.me.cls].ranged || (K.CLASS[spec.me.cls].specs[spec.me.spec || 0] || [])[2] && K.CLASS[spec.me.cls].specs[spec.me.spec || 0][2].ranged; let pressed = -9, tipAt = 0, soaked = 0, mode = 'cine', acc = 0, seenLog = 0, slow = 1, slowTo = 1, stop = 0, trauma = 0, clock = 0, step = 0, q = [], stunFx = 0, zoomFx = 0, abFx = 0, dark = 1, darkTo = 0, eyesT = 0, over = false, bolt = 0, boltIn = 5, view = 0, viewTo = 0, swing = 0, hidT = 0, fly = null, tip = '', hands = false, walking = false, ended = 0, glide = null, dead = false;
  const pm = {x:0, z:0, yaw:0, px:0, pz:0, py:0}, pf = {...pm}, show = {a:A0.hp / A0.max, b:B0.hp / B0.max}, spot = roadZ, mp = V(0, 0, roadZ), fp = V(0, 0, roadZ - 2.7), last = [V(), V()], lead = {a:0, b:0};
  const later = (t, f) => q.push({t, f}); // runs on game time, so slow motion stretches it
  const cine = v => { mode = v ? 'cine' : 'fight'; root.classList.toggle('cine', v); };
  const flashV = V(), flash = (r, g, b) => { if (!calm) flashV.set(r, g, b); }, hit = (tr, st) => { trauma = Math.min(1, trauma + tr); if (st > .06) stop = Math.max(stop, st); }, holdTime = (s, t) => { slow = slowTo = s; later(t * s, () => { slowTo = 1; }); };

  // ---------- camera: offsets are from you, turned by `view` (the line from the enemy to you) ----------
  const C = {p:V(), l:V(), f:50, tp:V(), tl:V(), tf:50, k:3}, shot = (p, l, f, k = 3, cut) => { C.tp.set(...p); C.tl.set(...l); C.tf = f; C.k = k; if (cut) { C.p.copy(C.tp); C.l.copy(C.tl); C.f = f; } };
  let level = Math.min(2, LEVELS.length - 1); const size = () => { const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, LEVELS[level]); R.setPixelRatio(pr); R.setSize(w, h, false); post.size(Math.round(w * pr), Math.round(h * pr)); W.size(w * pr, h * pr); cam.aspect = w / h; FX.m.uniforms.h.value = h * pr * .9; };
  on(window, 'resize', size); if (M.onclose) M.onclose(() => close());

  // ---------- words and numbers ----------
  const numbers=CombatNumbers(cam,()=>$('nums'),calm);
  const num=(text,p,col,sz)=>numbers.show(text,p,sz>=44?'heavy':'',col,sz);
  const call = (t, sub, hold) => { const c = $('call'); c.className = ''; c.textContent = t; if (sub) { const s = document.createElement('small'); s.textContent = sub; c.append(s); } void c.offsetWidth; c.className = hold ? 'hold' : 'on'; }, uncall = () => { if ($('call').className === 'hold') $('call').className = ''; };
  const mine = $('mine'), bars = () => { for (const [el, v] of [[mine.querySelector('.bar'), show.a], [$('foe').querySelector('.bar'), show.b]]) for (const i of el.children) i.style.transform = `scaleX(${v})`; $('hp').textContent = Math.round(show.a * spec.me.maxHp); mine.classList.toggle('low', show.a < .35); };
  const btns = Slots.build($('ring'), $('row'), wire), el = k => k === 'attack' ? $('attack') : btns.find(b => b.dataset.k === k); Slots.fill(btns, M.slots);
  // One thing at a time, the first time it matters, in slow motion
  const told = new Set(), teach = (id, title, sub, btn) => { if (know[id] || tip || told.has(id)) return; told.add(id); tip = id; tipAt = clock; call(title, sub, true); if (btn && el(btn)) el(btn).classList.add('hint'); slowTo = .3; }, unhint = () => { for (const b of root.querySelectorAll('.hint')) b.classList.remove('hint'); };
  const drop = () => { tip = ''; slowTo = 1; uncall(); unhint(); }, taught = id => { if (tip !== id) return; know[id] = 1; keep('sherwood.taught', know); tip = ''; slowTo = 1; uncall(); unhint(); };
  { const f = spec.foe, race = G.RACES[f.race]; $('name').textContent = f.name; $('lvl').textContent = G.t(`Level ${f.lvl} ${race ? race.n.replace(/ \(.*/, '') + ' ' : ''}${G.CLASSES[f.cls].n}`); }
  const POOL = {rage:'#ff8a4a,#b3301a', energy:'#ffe27a,#b38a1a', mana:'#7ab8ff,#1f57b8'};

  // ---------- bursts ----------
  const sparks = (p, n, c, sp = 5) => { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), e = rnd(-.3, 1), v = sp * rnd(.3, 1); FX.add(p.x, p.y, p.z, Math.cos(a) * v, e * v, Math.sin(a) * v, {l:rnd(.18, .6), c, s:rnd(.018, .042), g:9, dr:1.5, glow:3}); } FX.add(p.x, p.y, p.z, 0, 0, 0, {l:.14, c, s:.95, glow:.9}); };
  const gore = (p, n, d) => { for (let i = 0; i < n; i++) { const k = rnd(.2, 1.7); FX.add(p.x, p.y, p.z, d.x * k + rnd(-1, 1), rnd(-.2, 2.2), d.z * k + rnd(-1, 1), {l:rnd(.3, .75), c:[.16, .006, .01], s:rnd(.03, .1), g:7, dr:1, a:.9, gr:.6}); } FX.add(p.x, p.y, p.z, d.x * .6, .3, d.z * .6, {l:.4, c:[.1, .004, .008], s:.45, a:.5, gr:1.3, dr:2}); };
  const smoke = (p, n, c, s = .7, a = .3) => { for (let i = 0; i < n; i++) FX.add(p.x + rnd(-.3, .3), p.y + rnd(-.8, .5), p.z + rnd(-.3, .3), rnd(-.8, .8), rnd(-.1, .8), rnd(-.8, .8), {l:rnd(.7, 1.7), c, s:rnd(.5, 1) * s, a, gr:1.6, dr:1.6}); };
  const kickup = (p, n, s = 1) => { // water on a wet road, dust or snow on a dry one
    if (wet) for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), v = rnd(.3, 1.3) * s; FX.add(p.x + rnd(-.15, .15), p.y + .04, p.z + rnd(-.15, .15), Math.cos(a) * v, rnd(.6, 2) * s, Math.sin(a) * v, {l:rnd(.2, .5), c:[.3, .4, .43], s:rnd(.02, .05), a:.5, g:8}); }
    else { const c = spec.look === 'snow' ? [.5, .55, .6] : [.13, .12, .1]; for (let i = 0; i < n * .4; i++) { const a = rnd(0, 6.28), v = rnd(.2, .8) * s; FX.add(p.x + rnd(-.15, .15), p.y + .06, p.z + rnd(-.15, .15), Math.cos(a) * v, rnd(.1, .5) * s, Math.sin(a) * v, {l:rnd(.4, 1), c, s:rnd(.16, .36), a:.22, gr:1.4, dr:2.5}); } } };
  const burst = (p, c, i) => { W.burst.position.copy(p); W.burst.color.set(c); W.burst.intensity = i; }, strike = d => { if (wet) { bolt = 1; snd('thunder', d); } };
  const nade = made.nade || (made.nade = new T.Mesh(new T.IcosahedronGeometry(.07, 1), new T.MeshStandardMaterial({color:0x33363a, metalness:.8, roughness:.4, emissive:0xff5a18, emissiveIntensity:1.6}))); nade.visible = false; scene.add(nade);

  // ---------- what the engine reports ----------
  const mid = f => f.at('chest', [0, .3, .1]), up = (f, y = .4) => mid(f).add(V(0, y, 0)), dirTo = (a, b) => V(b.x - a.x, 0, b.z - a.z).normalize(), info = k => K.A[k] || {};
  // How each blow is swung: the motion and the seconds until it lands. Anything not named here gets a plain cut, and spells leave the hand.
  const MOVES = {}; for (const [m, t, ids] of [['slice', .15, 'rend hamstring wing rake whirlwind crusader storm hemo garrote riposte raptor counteratk'], ['diag', .16, 'sunder thunder lava overpower strider mongoose lacerate claw'], ['heroic', .18, 'heroic mortal bloodthirst slam maul spearing deathmark'], ['leapchop', .2, 'execute ravage ambush'], ['revenge', .17, 'revenge'], ['slam', .14, 'charge intercept rockethelm bash shieldslam concblow dbash leap'], ['chop', .14, 'cheap pounce disarm primal'], ['sin1', .1, 'sinister shank ghostly mutilate'], ['stab', .15, 'backstab shred rupture rip expose bite'], ['kidney', .12, 'kidney gouge'], ['kick', .13, 'kick pummel'], ['evis', .1, 'evis'], ['raise', 0, 'insignia wts wotf']]) for (const k of ids.split(' ')) MOVES[k] = [m, t];
  const spell = k => { const a = info(k); return !!a.spell && !a.weapon || k === 'magicdust' || a.trinket && !a.leap && k !== 'insignia'; }, shoot = k => k === 'shot' || !!info(k).shot, tint = k => new T.Color(Slots.tint(k)), glow = k => { const c = tint(k); return [c.r * 1.2, c.g * 1.2, c.b * 1.2]; };
  const drink = k => !!info(k).potion || k === 'tea' || k === 'stone' || k === 'bandage', gesture = (k, f) => spell(k) || shoot(k) ? ['throw', .16] : drink(k) ? ['drink', 0] : info(k).me ? ['raise', 0] : f.hero ? [['slice', .15], ['diag', .16]][Math.random() * 2 | 0] : [['sin1', .1], ['stab', .14]][Math.random() * 2 | 0], flying = [], wear = f => f === me ? wearA : wearB;
  const motion = (f, n, t, o) => { if (wear(f).now) wear(f).act('hit'); play(f, n, t, o); }, TOTEM = {ground:[.4, .9, 1.3], tremor:[.7, .5, .25], earthbind:[.5, .9, .3], searing:[1.4, .5, .15]}, props = [];
  const ringOut = (p, c, r = 6, n = 44, y = .25) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283; FX.add(p.x, y, p.z, Math.cos(a) * r * 2.6, rnd(0, .5), Math.sin(a) * r * 2.6, {l:rnd(.4, .7), c, s:rnd(.06, .13), glow:1.5, dr:3.4}); } }, pillar = (p, c, n = 30) => { for (let i = 0; i < n; i++) { const an = i / n * 6.283; FX.add(p.x + Math.cos(an) * .6, rnd(.1, 1.7), p.z + Math.sin(an) * .6, 0, rnd(.3, 1.2), 0, {l:rnd(.4, .9), c, s:rnd(.03, .07), glow:1.6, w:2}); } };
  const prop = (k, at, end, mineE) => { const c = info(k).arm ? glow(k) : TOTEM[k], g = new T.Group(), m = new T.MeshStandardMaterial({color:info(k).arm ? 0x2b2f33 : 0x5a3b22, roughness:.8, emissive:new T.Color(...c).multiplyScalar(.25)});
    if (info(k).arm) { const r = new T.Mesh(new T.TorusGeometry(.62, .035, 6, 26).rotateX(1.571), m); g.add(r); for (let i = 0; i < 9; i++) g.add(new T.Mesh(new T.ConeGeometry(.04, .2, 4).translate(Math.cos(i * .698) * .62, .1, Math.sin(i * .698) * .62), m)); } else { g.add(new T.Mesh(new T.CylinderGeometry(.13, .16, .95, 7).translate(0, .475, 0), m), new T.Mesh(new T.CylinderGeometry(.2, .13, .22, 7).translate(0, 1.0, 0), m), new T.Mesh(new T.BoxGeometry(.52, .07, .09).translate(0, .72, 0), m)); for (const x of [-.06, .06]) g.add(new T.Mesh(new T.SphereGeometry(.028, 6, 5).translate(x, 1.0, .17), new T.MeshBasicMaterial({color:new T.Color(...c)}))); g.traverse(o => { o.castShadow = true; }); }
    g.position.set(at.x, 0, at.z); g.rotation.y = foe.root.rotation.y + 3.1; scene.add(g); props.push({k, g, c, end, mineE, born:clock}); }, unprop = i => { const o = props.splice(i, 1)[0]; scene.remove(o.g); o.g.traverse(x => { if (x.geometry) { x.geometry.dispose(); x.material.dispose(); } }); };
  const cast = (k, A, D) => { const a = info(k), c = glow(k), from = A.at('wR', [0, .1, 0]), wind = a.me ? 1 : 1.5; burst(from, tint(k), 18); snd(a.me ? a.heal || a.hot || a.school === 'holy' ? 'holy' : 'potion' : a.school === 'nature' && a.dmg ? 'zap' : a.school === 'frost' ? 'chill' : 'whoosh', wind);
    if (a.me) return pillar(A.root.position, c); if (a.near) return ringOut(A.root.position, c, a.near * .9); if (k === 'judge' || k === 'swiftj' || k === 'hammer' || k === 'repent') { const p = D.root.position; for (let i = 0; i < 26; i++) FX.add(p.x + rnd(-.15, .15), 3.4 - i * .1, p.z + rnd(-.15, .15), 0, -6, 0, {l:.35, c, s:.14, glow:1.8}); return; }
    if (a.leech && !a.cast) { flying.push({t:0, a:from, D, c, fat:1}); return later(.2, () => flying.push({t:0, a:mid(D), D:A, c:[.4, 1.1, .35], fat:.8})); } flying.push({t:0, a:from, D, c, fat:a.dmg > 400 ? 1.9 : 1, bolt:a.school === 'nature' && !!a.dmg}); };
  const beam = (f, D, k) => { const a = info(k), c = glow(k), from = f.at('wR', [0, .12, 0]), to = a.me ? f.at('chest', [0, .2, 0]) : mid(D), back = a.leech || a.burn; if (a.me) { if (Math.random() < .5) pillar(f.root.position, c, 3); return; } for (let i = 0; i < 5; i++) { const u = Math.random(), w = Math.sin(clock * 9 + u * 9) * .09; FX.add(from.x + (to.x - from.x) * u + w, from.y + (to.y - from.y) * u + w * .7, from.z + (to.z - from.z) * u, (from.x - to.x) * (back ? .9 : -.9), 0, (from.z - to.z) * (back ? .9 : -.9), {l:rnd(.12, .3), c, s:rnd(.05, .13), glow:2}); } };
  const spells = dt => { for (const [f, D] of [[me, foe], [foe, me]]) if (f.charm && f.dis < .6) { const p = f.at('wR', [rnd(-.12, .12), rnd(0, .25), rnd(-.12, .12)]); FX.add(p.x, p.y, p.z, rnd(-.3, .3), rnd(.1, .8), rnd(-.3, .3), {l:rnd(.2, .45), c:f.charm, s:rnd(.04, .1), glow:1.8}); if (Math.random() < .2) burst(p, new T.Color(...f.charm), 9); if (f.beam) beam(f, D, f.beam); }
    for (let i = props.length; i--;) { const o = props[i]; if (M.t > o.end) { unprop(i); continue; } if (Math.random() < dt * 9) FX.add(o.g.position.x + rnd(-.3, .3), rnd(.05, info(o.k).arm ? .2 : 1), o.g.position.z + rnd(-.3, .3), 0, rnd(.1, .5), 0, {l:.8, c:o.c, s:.05, glow:1.3}); o.g.scale.y = Math.min(1, (clock - o.born) * 6); }
    for (let i = flying.length; i--;) { const f = flying[i], b = mid(f.D); f.t += dt / .16; const u = Math.min(1, f.t); if (f.arrow) { for (let j = 0; j < 5; j++) { const v = Math.max(0, u - j * .03); FX.add(f.a.x + (b.x - f.a.x) * v, f.a.y + (b.y - f.a.y) * v + Math.sin(v * Math.PI) * .12, f.a.z + (b.z - f.a.z) * v, 0, 0, 0, {l:.09, c:f.c, s:.045, glow:1.6}); } if (f.t >= 1) flying.splice(i, 1); continue; }
      for (let j = 0; j < (f.bolt ? 9 : 4); j++) { const v = f.bolt ? Math.random() * u : Math.max(0, u - j * .05), z = f.bolt ? .16 : .04; FX.add(f.a.x + (b.x - f.a.x) * v + rnd(-z, z), f.a.y + (b.y - f.a.y) * v + (f.bolt ? rnd(-z, z) : Math.sin(v * Math.PI) * .25), f.a.z + (b.z - f.a.z) * v + rnd(-z, z), 0, 0, 0, {l:rnd(.12, .34), c:f.c, s:rnd(.08, .17) * f.fat, glow:2.4}); } if (f.t >= 1) { sparks(b, 14, f.c, 4); burst(b, new T.Color(...f.c), 20); flying.splice(i, 1); } } };
  let warnT = 0, warnD = 1, warnC = false; const warn = (name, t, chan) => { $('cast').firstChild.textContent = name; $('cast').className = 'on'; warnT = 0; warnD = t; warnC = !!chan; }, unwarn = () => { $('cast').className = ''; if (tip === 'kck') { tip = ''; slowTo = 1; uncall(); unhint(); } };
  const unstun = () => { me.stun = false; root.classList.remove('stun'); Sound.muffle(false); stunFx = 0; if (tip === 'ins') { tip = ''; slowTo = 1; unhint(); } uncall(); }, used = id => { const b = el(id); if (b) { b.classList.add('used'); b.classList.remove('hint'); } };

  // What to say when the enemy does something that changes your plan
  const note = k => { const a = info(k), b = a.buff || {}; return b.immAll ? 'Nothing works on them until it fades' : b.immPhys ? 'Weapons can’t hurt them' : b.dodge >= .25 ? 'They’re dodging. Hold your big hits' : b.inp < .5 ? 'They’re shrugging off damage' : b.thorns > 100 ? 'Every hit hurts you back' : b.refl ? `The next ${b.refl} spell comes back at you` : b.ground ? 'It swallows your next spell' : b.out > 1 || b.outPhys > 1.15 || b.outMagic > 1.1 || b.crit > .3 || b.haste > 1.25 ? 'Their burst is coming' : (a.next || {}).instant ? 'Their next spell is instant' : ''; };
  const breaks = kind => { const s = A0.slots.filter(x => x && x.can && (info(x.id).frees || []).includes(kind) && !(info(x.id).use && !info(x.id).use.includes(kind) && !info(x.id).brk)); return (s.find(x => x.id !== 'insignia') || s[0] || {}).id; };
  const event = e => {
    const mineE = e.who === 'a', A = mineE ? me : foe, D = mineE ? foe : me, name = Slots.name(e.ab), a = info(e.ab), own = mineE ? A0 : B0;
    switch (e.k) {
      case 'use': {
        if (shoot(e.ab)) { if (!A.act || e.ab !== 'shot') motion(A, 'throw', .1, {after:1.6}); snd('bow1'); flying.push({t:0, a:A.at('wR', [0, .1, .2]), D, c:e.ab === 'shot' ? [1, .95, .8] : glow(e.ab), arrow:1}); lead[e.who] = .14; break; }
        if (a.vanish || a.sneak || a.shift) break;
        if (e.ab === 'pet' || a.pet || a.petOnly) { wear(A).snap(); snd('roar'); if (!a.me && a.dmg == null) flying.push({t:0, a:V(...(wear(A).petAt || A.root.position).toArray()).add(V(0, .9, 0)), D, c:glow(e.ab), fat:1}); if (!mineE && a.cc) call(name); break; }
        if (a.arm) { play(A, 'kneel', 0, {speed:1.6}); later(.35, () => A.stop()); const p = A.root.position; for (let i = props.length; i--;) if (props[i].mineE === mineE && info(props[i].k).arm) unprop(i); prop(e.ab, {x:p.x, z:p.z}, M.t + 20, mineE); snd('guard'); break; }
        if (TOTEM[e.ab]) { motion(A, 'raise', 0, {after:1.2}); const y = A.root.rotation.y, p = A.root.position, q = e.ab === 'searing' || e.ab === 'earthbind' ? .8 : -.7; prop(e.ab, {x:p.x + Math.cos(y) * q + Math.sin(y) * .5, z:p.z - Math.sin(y) * q + Math.cos(y) * .5}, M.t + (a.buff ? a.buff.dur : a.dot ? a.dot[1] : a.slow[1]), mineE); snd('thud'); if (a.near) ringOut(p, TOTEM[e.ab], a.near * .9); if (!mineE && note(e.ab)) call(name, note(e.ab)); break; }
        let [n, t] = MOVES[e.ab] || gesture(e.ab, A); if (e.ab === 'sinister' && (swing ^= 1)) { n = 'sin2'; t = .09; } if ((e.ab === 'cheap' || e.ab === 'ambush' || e.ab === 'pounce') && M.t < 3) { n = 'leap'; t = .05; }
        const direct=mineE && t>0 && !a.me && !spell(e.ab) && !a.cast && !a.thrown && !a.leap && n!=='leap' && n!=='leapchop';
        if(direct)t=A.strikeLead(has(A,n)?n:ALT[A.kind][n]||'slice',t);
        if (spell(e.ab)) cast(e.ab, A, D); motion(A, n, t, {after:1.1,direct}); lead[e.who] = t || 0; if (!spell(e.ab) && !a.me) { A.trR.on = .36; if (!A.hero) A.trL.on = .36; }
        if (t && !spell(e.ab)) snd(/^(kick|bash|charge|pummel|intercept|leap|dbash|shieldslam|concblow)$/.test(e.ab) ? 'kick' : 'whoosh', A.hero ? rnd(.85, 1.15) : rnd(1.4, 1.8));
        if (a.leap) { zoomFx = .1; kickup(A.root.position, 20, 1.6); if (mineE) call(name); } if (!a.spell && a.near) { snd('roar'); ringOut(A.root.position, a.cc ? [.6, .2, .9] : [1, .75, .4], a.near * .9); } if (e.ab === 'whirlwind') ringOut(A.root.position, [1, .85, .6], 2, 30, 1);
        if (e.ab === 'blink' || e.ab === 'disengage' || e.ab === 'glide') { const p = A.root.position; sparks(V(p.x, 1, p.z), 40, glow(e.ab), 5); zoomFx = mineE ? .12 : 0; for (const q of [.12, .26]) later(q, () => sparks(mid(A), 18, glow(e.ab), 3)); }
        if (a.brk || a.frees && A.stun) { snd('insignia'); const p = A.at('wR', [0, .5, 0]), c = e.ab === 'insignia' ? [.5, .82, 1] : glow(e.ab); burst(p, new T.Color(...c), 46); flash(.12, .2, .28); for (let i = 0; i < 40; i++) { const q = i / 40 * 6.283; FX.add(A.root.position.x, 1, A.root.position.z, Math.cos(q) * 5, rnd(-.2, .4), Math.sin(q) * 5, {l:rnd(.4, .7), c, s:.07, glow:1.6, dr:3}); } if (mineE) { if (tip === 'ins') taught('ins'); call('Free'); } else call(name, 'They break free'); }
        else if (!mineE && note(e.ab)) { snd('warnBlock'); call(name, note(e.ab)); } else if (mineE && (a.buff || a.next) && !a.spell && (a.cd || 0) >= 60) { snd('roar'); A.flash.set(.5, .2, .06); call(name); }
        break; }
      case 'cast': { const t = e.end - M.t; motion(A, a.me && !a.spell ? 'drink' : 'throw', e.chan ? .3 : t, {after:e.chan ? .02 : 1}); A.charm = glow(e.ab); A.beam = e.chan ? e.ab : null; snd(e.chan && a.dmg ? 'dread' : 'vanish'); if (!mineE) { snd('warnBlock'); warn(name, t, e.chan); const s = A0.slots.find(x => x && x.can && x.lit && (info(x.id).kick || info(x.id).cc && !info(x.id).cast)); if (s && t > .8 && a.spell) teach('kck', `They’re casting ${name}`, `${Slots.name(s.id)} stops it`, s.id); } break; }
      case 'castEnd': { const was = A.beam; A.charm = A.beam = null; if (!mineE) unwarn(); if (was) { A.stop(); break; } if (info(e.ab).shot) { snd('bow1'); flying.push({t:0, a:A.at('wR', [0, .1, .2]), D, c:[1, .8, .4], arrow:1}); lead[e.who] = .14; break; } lead[e.who] = .16; cast(e.ab, A, D); if (a.pet) wear(A).snap(); break; }
      case 'windup': {
        const t = e.end - M.t; if (a.thrown) { motion(A, 'throw', .26); later(.24, () => { const to = own.raw && own.raw.wind ? own.raw.wind.spot : {x:mineE ? pf.x : pm.x, z:mineE ? pf.z : pm.z}; fly = {t:0, d:Math.max(.1, t - .24), a:A.at('fR', [0, -.3, 0]), b:V(to.x * YD, .1, spot + (to.z + 1.5) * YD)}; nade.visible = true; }); if (mineE) { taught('hid'); } else warn(name, t); }
        break; }
      case 'windStop': case 'castStop': A.charm = A.beam = null; A.stop(); if (a.thrown) { nade.visible = false; fly = null; } if (!mineE) unwarn(); else if (e.why === 'moved') num('Cancelled', up(A), '#cfd8d2', 22); break;
      case 'hit': if (e.ab === 'pet') wear(A).snap(); // fall through
      case 'miss': case 'block': later(lead[e.k === 'block' ? (mineE ? 'b' : 'a') : e.who], () => land(e, mineE, A, D)); break;
      case 'item': if (mineE) { if (a.potion) taught('pot'); if (M.slots.includes(e.ab)) used(e.ab); } else if (a.potion) call(name, 'They drink'); break;
      case 'cc': later(lead[mineE ? 'b' : 'a'], () => { if (over) return; const kind = e.kind; if (K.HARD.includes(kind)) { A.stop(); A.stun = kind === 'stun' || kind === 'blind' || kind === 'sleep' || kind === 'incap'; snd(kind === 'poly' ? 'sheep' : kind === 'fear' ? 'dread' : kind === 'charm' ? 'holy' : e.ab === 'trap' ? 'chill' : 'thud');
          if (mineE) { root.classList.add('stun'); if (kind !== 'poly') Sound.muffle(true); if (!stunFx) { zoomFx = .06; abFx = .012; } stunFx = kind === 'poly' ? .45 : 1; const b = breaks(kind); if (e.sec > 1.6 && b) teach('ins', '', `${Slots.name(b)} breaks it${b === 'insignia' ? '. You only get one' : ''}`, b); } else call(Slots.KIND[kind]); }
        else { num(Slots.KIND[kind] || kind, up(A, .3), kind === 'root' ? '#9fd0ff' : '#d9b3ff', 26); snd(kind === 'root' ? /nova|frostbite/.test(e.ab) ? 'chill' : 'roots' : 'snuff'); } }); break;
      case 'stun': break;
      case 'stunEnd': A.stun = false; if (mineE) unstun(); break;
      case 'resist': num(e.why === 'dr' ? 'Immune' : 'Resisted', up(A), '#cfd8d2', 24); break;
      case 'locked': num('Interrupted', up(A), '#ffd873', 30); snd('parry'); sparks(A.at('wR', [0, .1, 0]), 26, [1, .8, .35], 5); break;
      case 'slow': later(lead[mineE ? 'b' : 'a'], () => num('Slowed', up(A, .3), '#9fd0ff', 20)); break;
      case 'form': { const f = e.form; if (A.act && !A.act.hold) A.stop(); if (f && !/battle|defensive|berserker/.test(f)) { snd(f === 'shadow' ? 'dread' : 'roar'); if (!mineE) call(T0(CombatNames.form[f])); } else if (f && !mineE) num(T0(CombatNames.form[f]), up(A, .5), '#cfd8d2', 18); break; }
      case 'dispel': num('Dispelled', up(A), '#fff0b8', 24); snd('dispel'); sparks(mid(A), 20, [1.1, 1, .7], 4); break;
      case 'trap': for (let i = props.length; i--;) if (props[i].mineE === mineE && info(props[i].k).arm) { const o = props[i]; sparks(V(o.g.position.x, .3, o.g.position.z), 40, o.c, 7); burst(V(o.g.position.x, .6, o.g.position.z), new T.Color(...o.c), 30); unprop(i); } snd(e.ab === 'firetrap' ? 'bomb' : 'chill'); hit(.4, .06); call(name, mineE ? 'They walked into it' : 'You walked into it'); break;
      case 'petOff': num('Banished', up(A, .6), '#d9b3ff', 24); break;
      case 'shieldBroke': num('Shield broken', up(A, .5), '#bfe9ff', 20); snd('snuff'); sparks(mid(A), 16, [.6, .85, 1.1], 4); break;
      case 'stealthIn': A.disTo = mineE ? .3 : 1; smoke(mid(A), 24, [.045, .03, .07], .9, .5); snd('vanish'); if (!mineE) { hidT = 0; unwarn(); play(foe, 'crouch'); heat(.2); darkTo = .75; boltIn = 1.7; const g = M.slots.find(k => k && (info(k).thrown || info(k).sees)); if (!know.hid && g && M.t > 3) teach('hid', 'They’re gone', `${wet ? 'Watch the puddles' : 'Watch the dust'}. ${Slots.name(g)} flushes them out`, g); else call('They’re gone'); } break;
      case 'stealthOut': A.disTo = 0; if (!mineE) { foe.dis = Math.min(foe.dis, .6); darkTo = 0; heat(1); if (M.t > 3) { play(foe, 'leap', .06); foe.trR.on = .4; snd('ambush'); zoomFx = .09; } if (tip === 'hid') taught('hid'); } break;
      case 'boom': { nade.visible = false; fly = null; if (!mineE) unwarn(); const p = V(e.x * YD, .5, spot + (e.z + 1.5) * YD); snd('bomb'); flash(1.1, .65, .28); burst(p, 0xff8a35, 48); sparks(p, 60, [1, .5, .16], 10); smoke(p, 16, [.14, .11, .09], 1.1, .4); kickup(p, 26, 2.4); hit(.9, .08); zoomFx = .1; break; }
      case 'heal': { const big = e.amt * scale[e.who] > spec.me.maxHp * .07; later(a.potion ? .45 : 0, () => { if (big) { snd(a.potion || e.ab === 'stone' ? 'potion' : 'holy'); burst(mid(A), 0x67ff6a, 16); pillar(A.root.position, [.35, 1, .32], 26); } if (e.amt > 4) num('+' + amt(e.amt, e.who), up(A), '#8bec77', big ? 38 : 19); show[e.who] = e.hp / own.max; bars(); }); break; }
      case 'flee': if (mineE) { me.stop(); call('Run!', 'They’re after the bag now'); } else call('They’re running'); break;
      case 'escaped': case 'death': over = true; finish(); break;
    }
  }, T0 = G.t;
  const land = (e, mineE, A, D) => {
    const p = mid(D), d = dirTo(A.root.position, D.root.position), hurtSide = mineE ? 'b' : 'a';
    if (e.k === 'miss') { num({range:'Out of reach', dodge:'Dodged', parry:'Parried', miss:'Missed', immune:'Immune', grounded:'Grounded', reflected:'Reflected'}[e.why] || 'Missed', p.add(V(0, .35, 0)), mineE ? '#cfd8d2' : '#bfe9ff', mineE ? 24 : 32); if (e.why === 'parry') { sparks(D.at('wR', [0, .5, 0]), 20, [1, .78, .4], 6); snd('parry'); play(D, 'guard', 0, {speed:1.6}); } else if (e.why === 'dodge') play(D, 'dodgeB', 0, {speed:1.2}); else if (e.why === 'reflected' || e.why === 'grounded') { snd('dispel'); sparks(p, 24, [.6, .9, 1.2], 6); } return; }
    if (e.k === 'block') { const h = A.at('wL', [0, .05, .12]); sparks(h, 14, [1, .7, .35], 4); snd('guard'); play(A, 'guard', 0, {speed:1.4}); return; } // here A is the one holding the shield
    const big = e.crit && e.dmg > 90 || e.dmg > 260, a = info(e.ab), dot = !!a.dot && e.dmg < 60 || !!a.chan || /^(thorns|touch|lshield|windfury)$/.test(e.ab); if (e.hp != null) show[hurtSide] = Math.min(show[hurtSide], e.hp / (mineE ? B0 : A0).max); bars(); wear(D).act('hurt'); wear(D).hitK = 1; if (!e.dmg) { if (clock - soaked > .9) { soaked = clock; num('Absorbed', p, '#bfe9ff', 20); } return; } const n = amt(e.dmg, hurtSide);
    if (e.blocked) return num('-' + n, p, '#c9d3cd', 22);
    num((mineE ? '' : '-') + n, p, mineE ? big ? '#ffd873' : '#f2f1e6' : '#ff8a76', big ? 44 : dot || /^(swing|shot|pet)$/.test(e.ab) ? 20 : 28);
    if (dot || e.ab === 'pet') { if (!spell(e.ab)) gore(p, 2, d); return; }
    if(mineE || big)post.impact.start(p,big || e.crit,spell(e.ab),!mineE,A.hero?.52:-.64);
    if (e.ab === 'shot') { snd('flesh'); gore(p, 2, d); D.push(d.x * 1.6, 0); return; } if (e.ab === 'swing') { if (wear(A).now) wear(A).act('hit'); if (!A.act) { play(A, A.hero ? 'slice' : 'sin2', .06, {after:1.3}); A.trR.on = .25; } snd('slash'); gore(p, 2, d); D.push(d.x * 1.2, 0); hit(.05, 0); return; }
    D.flash.set(mineE ? .8 : big ? .8 : .3, mineE ? .6 : .07, mineE ? .42 : .05); if (!spell(e.ab)) gore(p, big ? 18 : 7, d); sparks(p, big ? 16 : 6, spell(e.ab) ? glow(e.ab) : [1, .8, .5], big ? 6 : 3.5); snd(big ? 'thud' : spell(e.ab) ? 'snuff' : 'slash'); if (big) snd('flesh'); hit(big ? .5 : .18, big ? .085 : 0);
    const loc = V(d.x, 0, d.z).applyAxisAngle(V(0, 1, 0), -D.root.rotation.y); D.push(loc.x * (big ? 7 : 3.4), loc.z * (big ? 7 : 3.4), rnd(-1.5, 1.5)); if (big && !D.act && !D.stun) play(D, Math.random() < .5 ? 'hitA' : 'hitB');
    if (!mineE) { U.hurt.value = Math.min(1, U.hurt.value + (big ? .62 : .16)); if (show.a < .4 && !over && potion && A0.bag[potion] && K.A[potion].heal) teach('pot', 'You’re bleeding out', 'Drink the potion now, or gamble', potion); } else if (big && a.dmg > 400) { zoomFx = .06; call(Slots.name(e.ab)); }
  };

  // ---------- how it begins ----------
  const lerpA = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
  const follow = (k, dt) => { // draw between the last two rule steps
    for (const [o, v, i, f] of [[pm, mp, 0, me], [pf, fp, 1, foe]]) { v.set((o.px + (o.x - o.px) * k) * YD, 0, spot + (o.pz + (o.z - o.pz) * k + 1.5) * YD); f.root.rotation.y = lerpA(o.py, o.yaw, k); if (dt > 0) { const dx = (v.x - last[i].x) / dt, dz = (v.z - last[i].z) / dt, y = f.root.rotation.y; f.vel.set(Math.cos(y) * dx - Math.sin(y) * dz, 0, Math.sin(y) * dx + Math.cos(y) * dz).clampLength(0, 7); last[i].copy(v); } }
    if (!hidden()) viewTo = Math.atan2(mp.x - fp.x, mp.z - fp.z); };
  const follows = cut => { const D = mp.distanceTo(fp), d = Math.min(9, D), wide = Math.min(1, Math.max(0, d - 2) / 6), far = Math.min(1, Math.max(0, D - 7) / 12); shot([1.3 - wide * .4 - far * .15, 2.2 + wide * .3 - far * .3, 2.95 + wide * .7 + far * .6], [.08 + far * .25, .42 + wide * .15 + far * .2, -Math.max(1.3, d * .66)], 56 + wide * 4 - far * 15, 5, cut); };
  const sync = () => { for (const [o, f] of [[pm, A0], [pf, B0]]) if (f.x !== undefined) Object.assign(o, {x:f.x, z:f.z, yaw:f.yaw, px:f.x, pz:f.z, py:f.yaw}); follow(1, 0); viewTo = Math.atan2(mp.x - fp.x, mp.z - fp.z); view = viewTo; last[0].copy(mp); last[1].copy(fp); me.cape.first = foe.cape.first = true; };
  const fight = hard => { cine(false); walking = false; eyesT = 0; me.mode = 'guard'; sync(); follows(true); heat(1); if (hard) { slow = .35; C.p.multiplyScalar(1.12); zoomFx = .16; abFx = .03; trauma = 1; } slowTo = 1; };
  const clearing = v => { wagon = v; W.arena(spot - .4, v); };
  bars();
  if (first.b) { // cut to your face: the eyes open behind you
    clearing(spec.look === 'forest' && spec.seed % 2 === 0); me.root.rotation.y = foe.root.rotation.y = Math.PI; me.mode = 'walk'; walking = true; view = 0; mp.set(0, 0, spot + 1.4); shot([-.8, 1.62, -3], [.06, 1.36, 2], 40, .9, true); C.tp.set(-.72, 1.62, -2.55); fp.set(-.42, 0, spot + 2.6);
    later(1.1, () => { walking = false; me.mode = 'guard'; snd('step'); fp.set(-.42, 0, mp.z + 1.9); }); later(1.5, () => { eyesT = 1; snd('glint', .2); }); later(1.8, () => strike(.5));
    later(2.35, () => { foe.disTo = 0; foe.dis = .5; eyesT = 0; play(foe, 'leap', 0, {speed:.75}); foe.trR.on = .5; snd('whoosh', .6); slow = slowTo = .55; });
    later(2.6, () => { snd('ambush'); flash(2.6, 2.3, 2.1); foe.stop(); foe.dis = foe.disTo = 0; fight(true); });
  } else { // you see each other down the road, or you are the one who creeps up
    clearing(spec.look === 'forest' && spec.seed % 4 === 0); sync(); follows(true); foe.dis = 1; foe.disTo = 0; if (first.a) { me.dis = me.disTo = .3; me.u.uE.value.set(.05, .06, .11); play(me, 'crouch'); } const [x, y, z2] = C.p.toArray(); shot([x - .7, y - .7, z2 + .6], C.l.toArray(), C.f + 4, 1.1, true); C.tp.set(x, y, z2); C.tf -= 4;
    later(.5, () => { call(first.a ? 'They haven’t seen you' : spec.first === 'me' ? 'There they are' : 'They’ve found you', spec.place && G.t(spec.place)); snd('glint', .2); }); later(1.7, () => { if (!first.a) snd('ambush'); const p = C.p.clone(), l = C.l.clone(), f = C.f; fight(false); C.p.copy(p); C.l.copy(l); C.f = f; });
  }

  // ---------- how it ends ----------
  const finish = () => { if (ended) return; ended = 1; later(.02, () => {
    const r = M.result(), D = mp.distanceTo(fp); me.charm = foe.charm = me.beam = foe.beam = null; me.stun = foe.stun = false; unwarn(); tip = ''; unstun(); uncall(); darkTo = 0; foe.stun = foe.guarding = me.guarding = false; foe.vel.set(0, 0, 0); me.vel.set(0, 0, 0); cine(true); $('stick').className = ''; stick.id = null; stick.x = stick.y = 0; hands = false; me.disTo = foe.disTo = 0; unhint(); heat(0); Sound.rage(0); let wait;
    if (M.how === 'escaped' || M.how === 'time') { shot([.4, 2.2, 3.4], [.1, .8, -4], 56, 1.1); call(r.how === 'dropped' ? 'You got away' : r.win ? 'They fall first' : r.how === 'fled' ? 'They got away' : r.how === 'draw' ? 'Nobody wins' : 'You fall first', r.how === 'dropped' ? 'The bag is theirs now' : '', true); wait = 2.4; }
    else if (r.win) { wait = 4.4; foe.stop(); play(foe, 'kneel'); me.free = foe.free = true; snd('whoosh', .5); slow = slowTo = .55; strike(1.4); const d = dirTo(fp, mp), blow = () => { const p = mid(foe); post.impact.start(p,true); play(foe, 'die'); gore(p, 40, d.clone().multiplyScalar(-1.6)); sparks(p, 30, [1, .8, .5], 7); flash(.9, .8, .7); hit(.9, .2); zoomFx = .1; snd('finish'); foe.flash.set(1, .7, .45); slow = slowTo = .28; show.b = 0; bars(); };
      if (D < 5) { glide = {t:0, from:mp.clone(), to:fp.clone().addScaledVector(d, 2.1)}; play(me, 'finish', .62); me.trR.on = 1; shot([2.75, 1.15, .4], [.15, .75, -1.45], 50, 40, true); C.tp.set(2.5, 1.0, .1); C.k = 1.2; }
      else { play(me, 'throw', .5); const k = lastShot; later(.42, () => flying.push({t:0, a:me.at('wR', [0, .1, 0]), D:foe, c:k ? glow(k) : [1, .8, .5], fat:2})); shot([1.9, 1.3, 3.4 - D], [0, .7, -D], 48, 40, true); C.tp.set(1.6, 1.15, 3.1 - D); C.k = 1.2; }
      later(.6, blow); later(.95, () => { slowTo = 1; kickup(fp, 34, 2); snd('thud'); });
      later(1.9, () => { play(me, 'win'); snd('win'); shot([1.5, 1.7, 4.2], [0, .2, -2.4], 54, 1.1, true); shot([1.0, 2.35, 3.3], [0, -.5, -2.4], 54, 1.1); call('They’re dead', '', true); }); }
    else { wait = 3.8; play(me, 'die', 0, {speed:.9}); snd('lose'); slow = slowTo = .4; later(.6, () => { slowTo = 1; }); darkTo = .35; foe.stop(); later(.5, () => play(foe, 'gloat')); later(1.3, () => { snd('thud'); kickup(mp, 26, 1.6); call('You fell', '', true); }); shot([1.5, 1.7, 2.3], [.25, -.25, -1.7], 56, 1.1); }
    later(wait, leave); ended = 2; }); };
  const leave = () => { if (ended === 3) return; ended = 3; root.classList.add('out'); setTimeout(close, 430); };
  const close = () => { if (dead) return; dead = true; for (const f of offs) f(); for (const f of [me, foe]) { f.root.visible = false; f.cape.mesh.visible = f.trR.mesh.visible = f.trL.mesh.visible = false; f.stop(); } scene.remove(nade); while (props.length) unprop(0); wearA.clear(); wearB.clear(); Sound.muffle(false); Sound.rage(0); heat(0); G.fights.now = null; document.documentElement.classList.remove('fighting'); S.lend(false); S.pause(false); root.remove(); if (M.close) M.close(); done(M.result()); };
  on(root, 'pointerdown', () => { if (ended === 2 && mode === 'cine' && endAt > 1.4) leave(); }); let endAt = 0;

  // ---------- touch and keys ----------
  const stick = {x:0, y:0, id:null, ox:0, oy:0}, live = () => mode === 'fight' && !over;
  const press = k => { if (!live()) return; pressed = clock; M.press(k); if (tip === 'atk') taught('atk'); }, buzz = n => { if (navigator.vibrate) navigator.vibrate(n); };
  // A refused press says why, unless it is about to be ready and the engine will keep it waiting
  // Acknowledge every input locally. Wait for the combat event before
  // committing the body to an attack that might be blocked or queued.
  const use = k => { if (!k || !live()) return;
    const button=el(k);
    if(button){
      button.classList.add('dn');
      setTimeout(()=>button.classList.remove('dn'),110);
    }
    buzz(10); if (k === 'attack') return press(k); const v = A0, s = v.slots.find(x => x && x.id === k); if (tip === 'kck') taught('kck'); if (s && s.why && !(s.why === 'cd' && s.cd < .4)) { const w = $('why'); w.textContent = Slots.why(s.why, v.cc, info(k).fin && v.cp < info(k).fin ? 'combo points' : v.resName); w.className = ''; void w.offsetWidth; w.className = 'on'; } press(k); };
  function wire(b) { const key = () => b.id === 'd-attack' ? 'attack' : b.dataset.k === 'null' ? null : b.dataset.k;
    b.type = 'button'; b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); use(key()); }); b.addEventListener('click', e => { if (e.detail === 0) use(key()); }); }
  wire($('attack')); $('run').addEventListener('click', () => { if (live()) { M.flee(); $('run').classList.remove('show'); } });
  $('snd').classList.toggle('off', !S.sound); $('snd').onclick = () => { G.ui.acts.sound(!S.sound); if (S.sound) heat(live() ? 1 : 0); else Sound.heat(0); $('snd').classList.toggle('off', !S.sound); };
  const knob = $('stick');
  on(root, 'pointerdown', e => { if (!live() || stick.id !== null || e.target.closest('button')) return; stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY; hands = true; try { root.setPointerCapture(e.pointerId); } catch (x) {} knob.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; knob.firstChild.style.transform = ''; knob.className = 'on'; $('thumb').classList.add('off'); });
  on(root, 'pointermove', e => { if (e.pointerId !== stick.id) return; let x = (e.clientX - stick.ox) / 44, y = (e.clientY - stick.oy) / 44; const l = Math.hypot(x, y); if (l > 1) { stick.ox += x * 44 * (1 - 1 / l); stick.oy += y * 44 * (1 - 1 / l); x /= l; y /= l; knob.style.transform = `translate(${stick.ox}px,${stick.oy}px)`; } knob.firstChild.style.transform = `translate(${x * 40}px,${y * 40}px)`; if (l < .22) x = y = 0; stick.x = x; stick.y = y; });
  for (const n of ['pointerup', 'pointercancel']) on(root, n, e => { if (e.pointerId !== stick.id) return; stick.id = null; stick.up = clock; stick.x = stick.y = 0; knob.className = ''; });
  const KEY = c => c === 'KeyJ' || c === 'Space' ? 'attack' : c === 'Minus' ? btns[10].dataset.k : c === 'Equal' ? btns[11].dataset.k : /^Digit\d$/.test(c) ? btns[(+c[5] || 10) - 1].dataset.k : null, held = new Set(), DIR = {KeyW:[0, -1], ArrowUp:[0, -1], KeyS:[0, 1], ArrowDown:[0, 1], KeyA:[-1, 0], ArrowLeft:[-1, 0], KeyD:[1, 0], ArrowRight:[1, 0]}, steer = () => { stick.x = stick.y = 0; for (const k of held) { stick.x += DIR[k][0]; stick.y += DIR[k][1]; } };
  on(window, 'keydown', e => { if (e.repeat || !live()) return; const k = KEY(e.code); if (k && k !== 'null') { e.preventDefault(); use(k); } else if (DIR[e.code]) { e.preventDefault(); held.add(e.code); hands = true; steer(); } }); on(window, 'keyup', e => { if (held.delete(e.code)) { stick.up = clock; steer(); } });
  on(document, 'gesturestart', e => e.preventDefault()); on(document, 'visibilitychange', () => Sound.sleep(document.hidden));

  // ---------- the buttons and bars ----------
  let restWas = null, cpWas = 0, fled = false, nextWas = '', readyWas = false, ccWas = {}, ccOf = 1;
  const cps = $('flow'), hud = real => {
    const v = A0, at = $('attack'), n = v.next || nextWas || M.loop[0].do, ready = v.gcd <= 0 && !!v.next && !v.busy && !v.stun, left = Math.max(0, acc); const rest = !v.next && !v.busy && B0.cc && /poly|incap|blind|sleep|charm/.test(B0.cc.kind); if (rest !== restWas) { restWas = rest; nextWas = ''; if (rest) at.querySelector('span').textContent = 'Let it last'; }
    if (!rest && n !== nextWas) { nextWas = n; at.querySelector('svg').outerHTML = Slots.svg(n); at.querySelector('span').textContent = Slots.name(n); at.classList.toggle('lit', info(n).dmg > 290 || !!info(n).fin); }
    if (ready !== readyWas) { readyWas = ready; at.classList.toggle('ready', ready); if (ready) snd('ready'); } at.classList.toggle('off', !v.next); at.style.setProperty('--cd', Math.max(0, (v.gcd - left) / v.gcdLen).toFixed(3)); let lit = 0;
    v.slots.forEach((x, i) => { if (!x) return; const b = btns[i], off = K.A[x.id] && !K.A[x.id].off && v.gcd > 0, wait = Math.max(x.cd, off ? v.gcd : 0), of = x.cd >= wait ? x.of || v.gcdLen : v.gcdLen; b.style.setProperty('--cd', Math.min(1, wait / of).toFixed(3));
      const t = x.cd > Math.max(1, v.gcd + .06) && x.of > 1 ? x.cd > 99 ? Math.ceil(x.cd / 60) + 'm' : Math.ceil(x.cd) + '' : '', on = !!x.lit && !v.away && x.can && lit++ < 3; if (b.children[1].textContent !== t) b.children[1].textContent = t; b.classList.toggle('off', !x.can && x.why !== 'cd' && !!x.why); b.classList.toggle('hint', tip ? b.classList.contains('hint') : on); });
    for (const [id, a] of [['aurasA', v.auras], ['aurasB', hidden() ? [] : B0.auras]]) { const top = a.filter(x => !/^(hamroot|travelspd)$/.test(x.id)).sort((p, r) => (K.HARD.includes(r.kind) - K.HARD.includes(p.kind)) || (id === 'aurasA' ? r.bad - p.bad : 0) || p.left - r.left).slice(0, id === 'aurasA' ? 4 : 8), box = $(id), key = top.map(x => x.id).join(); if (box.dataset.k !== key) { box.dataset.k = key; box.innerHTML = top.map(x => `<i class="${x.bad ? 'bad' : ''}" style="--tint:${Slots.tint(x.id)}" title="${esc(Slots.name(x.id))}">${Slots.svg(x.id, x.kind)}<b></b></i>`).join(''); } top.forEach((x, i) => { box.children[i].lastChild.textContent = x.left < 30 ? Math.ceil(x.left) : ''; }); }
    { const c = v.cc, b = $('cc'); b.className = c ? 'on' : ''; if (c) { if (c.kind !== ccWas.kind || c.left > ccWas.left + .05) ccOf = Math.max(c.left, .1); b.firstChild.textContent = Slots.KIND[c.kind] || Slots.name(c.id); b.lastChild.style.transform = `scaleX(${Math.min(1, c.left / ccOf)})`; } ccWas = c || {}; }
    $('run').classList.toggle('show', show.a < .4 && !fled);
    const pool = (v.resName || 'Mana').toLowerCase(); if (mine.dataset.res !== pool) { mine.dataset.res = pool; mine.querySelector('.rage .fill').style.background = `linear-gradient(${POOL[pool] || POOL.mana})`; } mine.querySelector('.rage .fill').style.transform = `scaleX(${Math.min(1, v.res / 100)})`;
    const combo = spec.me.cls === 'rogue' || v.form === 'cat' || spec.me.cls === 'druid' && v.form === 'stealth'; if (cps.children.length !== (combo ? 5 : 0)) cps.innerHTML = combo ? '<i></i>'.repeat(5) : ''; if (combo) for (let i = 0; i < 5; i++) cps.children[i].className = i < v.cp ? 'on' : ''; if (v.cp > cpWas && v.cp === 5) snd('flow', 5); cpWas = v.cp;
    { const c = v.cast || v.windup, b = $('own'); b.className = c ? 'on' : ''; if (c) { b.firstChild.textContent = Slots.name(c.ab); const u = Math.min(1, Math.max(0, (c.left - left) / c.of)); b.lastChild.style.transform = `scaleX(${c.chan ? u : 1 - u})`; } }
    warnT += real * slow; { const u = Math.min(1, warnT / warnD); $('cast').lastChild.style.transform = `scaleX(${warnC ? 1 - u : u})`; }
    if (!know.atk && !tip && ready && M.t > 1) teach('atk', 'Tap Attack', 'Each tap fires your next ability. Keep the rhythm', 'attack');
    if (v.away && !tip && M.t > 3.2) { if (!$('call').className) call('Fighting by your plan', 'Tap Attack to take over', true); } else if ($('call').textContent.startsWith('Fighting by')) uncall();
  };
  const take = (o, v) => { if (v.x !== undefined) { o.x = v.x; o.z = v.z; o.yaw = v.yaw; } };
  // Without a finger on the stick your feet do the obvious thing: keep up with them, or stay in casting range. Only while you are playing.
  const feet = () => { if (hands && stick.id === null && !held.size && clock - stick.up > .8) hands = false; if (hands) return M.move(-stick.x, -stick.y); const v = A0, d = B0.stealth || B0.x === undefined ? 0 : Math.hypot(v.x - B0.x, v.z - B0.z); M.move(0, v.away || v.busy || fled || clock - pressed > 3 || (B0.cc && /poly|incap|blind|sleep/.test(B0.cc.kind) && far) ? 0 : d > (far ? 26 : 2.4) ? 1 : 0); };
  const rules = dt => {
    acc += dt; while (acc >= M.dt && !M.over) { feet(); if (!M.next()) { acc = M.dt; break; } acc -= M.dt; for (const o of [pm, pf]) { o.px = o.x; o.pz = o.z; o.py = o.yaw; } A0 = M.view('a'); B0 = M.view('b'); take(pm, A0); take(pf, B0);
      for (const e of M.log()) { if (e.k === 'flee' && e.who === 'a') fled = true; if (e.who === 'a' && (e.k === 'hit') && info(e.ab).range && info(e.ab).range[1] > 9) lastShot = e.ab; event(e); } }
    if (M.over) { over = true; return finish(); } follow(Math.min(1, acc / M.dt), dt); follows(); };
  let lastShot = null;

  // ---------- every frame ----------
  const sh = V(), off = V(), look = V(), UP = V(0, 1, 0);
  const frame = real => {
    real = Math.min(real, .05); clock += real; let dt; slow += (slowTo - slow) * Math.min(1, real * 9); if (stop > 0) { stop -= real; dt = real * .02; } else dt = real * slow; if (M.live && mode === 'fight' && !over) { dt = real; slow = 1; } if (ended === 2) endAt += real;
    for (let i = 0; i < q.length; i++) if ((q[i].t -= dt) <= 0) { const f = q.splice(i--, 1)[0].f; f(); if (dead) return; }
    if (tip && clock - tipAt > (tip === 'atk' ? 8 : 3.2)) drop(); // the moment has passed
    if (live()) { rules(dt); if (live()) hud(real); }
    if (walking) { mp.z -= 1.17 * dt; const s = Math.floor((me.walk + 1.2) / Math.PI); if (s !== step) { step = s; snd('step'); kickup(V(0, 0, mp.z - .2), 4, .6); } }
    else if (mode === 'fight' && !wearA.now && Math.floor(me.walk / Math.PI) !== step) { step = Math.floor(me.walk / Math.PI); if (me.v.lengthSq() > 1) { snd('step'); kickup(mp, 5, .8); } }
    if (glide) { glide.t += dt / .5; const u = Math.min(1, glide.t); mp.lerpVectors(glide.from, glide.to, u * u * (3 - 2 * u)); if (u >= 1) glide = null; }
    if (hidden() && M.t > 3 && live()) { hidT -= dt; if (hidT <= 0) { hidT = .27; kickup(fp, 9, 1.1); } foe.dis += ((bolt > .15 ? .72 : 1) - foe.dis) * Math.min(1, real * 12); foe.disTo = foe.dis; }
    if (fly) { fly.t += dt; const u = Math.min(1, fly.t / fly.d); nade.position.lerpVectors(fly.a, fly.b, u); nade.position.y += Math.sin(u * Math.PI) * 1.1; FX.add(nade.position.x, nade.position.y, nade.position.z, 0, .2, 0, {l:.25, c:[1, .5, .15], s:.06, glow:1.5}); }
    // light, fighters, cloth
    const gy = p => Math.abs(p.x) > 2.6 ? Land.hills(p.x, p.z) : 0; me.root.position.set(mp.x, gy(mp), mp.z); foe.root.position.set(fp.x, gy(fp), fp.z); me.gust = foe.gust = .9 + .5 * Math.sin(clock * .7) + (walking ? 1.1 : 0); me.update(dt); foe.update(dt); if (mode === 'fight' || ended) { wearA.update(dt, me, A0, spec.me.cls, FX, ended ? null : foe.root.position, A0.pet !== false && !ended); wearB.update(dt, foe, B0.auras ? B0 : BLANK, spec.foe.cls, FX, ended ? null : me.root.position, B0.pet !== false && !hidden() && !ended); } if (eyesT) { foe.B.head.visible = true; if (foe.B.eyes) foe.B.eyes.opacity = 1; }
    for (const [i, f, k] of [[0, me, 'oL'], [1, me, 'oR'], [2, foe, 'oL'], [3, foe, 'oR']]) { W.feet[i].setFromMatrixPosition(f.B[k].matrixWorld); if (f.dis > .9) W.feet[i].y = 9; }
    const lp = me.at('pelvis', [.3, .12, .3]); W.lantern.position.set(lp.x + (walking ? .95 : -.1), 1.5, mp.z + (walking ? -1.25 : .9)); W.lantern.intensity = (mode === 'fight' ? 2 : 2.8) * (1 - day() * .85) * (1 + .09 * Math.sin(clock * 11) + .06 * Math.sin(clock * 23.7)) * (1 - dark * .8);
    if (wet) { boltIn -= dt; if (boltIn < 0 && mode === 'fight') { boltIn = rnd(9, 20); strike(rnd(.5, 1.8)); } } bolt = Math.max(0, bolt - real * 1.9); W.bolt.value = calm ? 0 : bolt * bolt * (bolt > .82 || bolt < .66 ? 1 : .15);
    if (wagon && Math.random() < dt * 34) { const a = rnd(-1.3, 1.3), z = site.group.position.z + site.z; FX.add(site.x + a, rnd(.8, 1.9), z + rnd(-.5, .5), rnd(-.2, .7), rnd(.9, 2.4), rnd(-.3, .3), {l:rnd(.8, 2.4), c:[1, .42, .1], s:rnd(.015, .04), glow:2.2, w:2.5, dr:.5}); if (Math.random() < .3) FX.add(site.x + a, 2.4, z, rnd(.1, .6), rnd(.7, 1.2), 0, {l:3, c:[.03, .028, .028], s:rnd(.5, .9), a:.32, gr:2.4}); }
    W.burst.intensity *= Math.exp(-real * 9); const cz = walking || !M.t ? mp.z : (mp.z + fp.z) / 2 + 2, cx = (mp.x + fp.x) / 2; W.update(dt, cz, cam, true); W.flake(FX, cz, dt); scene.fog.density = Math.min(scene.fog.density, .034); W.moon.intensity = W.moon.intensity * (1 - dark * .55) + W.bolt.value * 5; W.moon.target.position.x = cx; W.moon.position.x += cx; W.moon.target.updateMatrixWorld();
    spells(dt); FX.update(dt);
    // camera
    const k = 1 - Math.exp(-real * C.k); C.p.lerp(C.tp, k); C.l.lerp(C.tl, k); C.f += (C.tf - C.f) * k; if (live()) { const o = Math.abs(lerpA(view, viewTo, 1) - view); view = lerpA(view, viewTo, 1 - Math.exp(-real * (4 + Math.min(14, o * 12)))); } // swings faster the further they get round you
    trauma = Math.max(0, trauma - real * 1.9); const tr = calm ? 0 : trauma * trauma, wob = calm ? 0 : 1; sh.set(Math.sin(clock * 71) + Math.sin(clock * 43), Math.sin(clock * 63 + 2) + Math.sin(clock * 37), 0).multiplyScalar(tr * .055);
    const wide = Math.max(0, cam.aspect - .75), near = 1 - Math.min(.16, wide * .16); off.set(C.p.x + sh.x + .035 * wob * Math.sin(clock * .6), C.p.y + sh.y + .025 * wob * Math.sin(clock * .83), C.p.z * near).applyAxisAngle(UP, view); cam.position.copy(off).add(mp);
    if (wagon) { const dx = cam.position.x - site.x, dz = cam.position.z - site.group.position.z - site.z, d = Math.hypot(dx, dz); if (d < 2.6) { cam.position.x += dx / (d || 1) * (2.6 - d); cam.position.z += dz / (d || 1) * (2.6 - d); } } cam.position.y = Math.max(cam.position.y, Land.hills(cam.position.x, cam.position.z) + .35);
    look.set(C.l.x + sh.x * .6, C.l.y + sh.y * .6 + Math.min(.5, wide * .5), C.l.z).applyAxisAngle(UP, view).add(mp); cam.lookAt(look); cam.rotateZ(tr * .03 * Math.sin(clock * 51)); cam.fov = C.f * (1 - Math.min(.2, wide * .22)); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    // grade
    const low = live() && show.a < .3; dark += (darkTo - dark) * Math.min(1, real * 3.5); U.dark.value = dark; U.day.value = day(); U.hurt.value = Math.max(low ? .3 + .14 * Math.sin(clock * 7.6) : 0, U.hurt.value - real * 1.5); U.grey.value += ((stunFx ? .8 : 0) - U.grey.value) * Math.min(1, real * 8); flashV.multiplyScalar(Math.exp(-real * 13)); U.flash.value.copy(flashV); zoomFx *= Math.exp(-real * 7); abFx *= Math.exp(-real * 7); U.zoom.value = calm ? 0 : zoomFx; U.ab.value = calm ? 0 : abFx + tr * .008; U.t.value = clock % 60;
    me.u.uNight.value=foe.u.uNight.value=1-U.day.value;
    post.impact.update(real,cam);
    if (!api.fast) { W.sight(cam.position, mp, walking ? mp : fp); if (wet) W.reflect(R, cam); post.render(scene, cam); } if (S.sound) { if (live()) Sound.rage(1 - Math.min(show.a, show.b)); Sound.tick(real, low); }
    numbers.draw(real);
  };
  const api = G.fights.now = {F:M.F, M, frame, use, el, wearA, wearB, get a() { return A0; }, get b() { return B0; }, stick, spec, get mode() { return mode; }, get ended() { return ended; }, set hands(v) { hands = v; }, me, foe, mp, fp, cam, R, W, close}; // for tests
  { const l = level; level = 0; size(); const hid = [nade, me.trR.mesh, me.trL.mesh, foe.trR.mesh, foe.trL.mesh], d = [me.dis, foe.dis]; hid.forEach(o => { o.visible = true; }); foe.dis = .5; foe.update(0); U.zoom.value = .1; wearA.warm(true); wearB.warm(true); if (wet) W.reflect(R, cam); post.render(scene, cam); hid.forEach(o => { o.visible = false; }); U.zoom.value = 0; wearA.warm(false); wearB.warm(false); [me.dis, foe.dis] = d; level = l; size(); } // draw everything once, so nothing has to be prepared mid-fight
  let then = 0, soft = 1 / 60, rest = 0; const ts = [], pace = Pace(LEVELS, level, l => { level = l; size(); rest = 15; });
  const loop = t => { if (dead) return; requestAnimationFrame(loop); if (G.fights.step) return; const d = (t - then) / 1000; then = t; if (d > .5 && !M.live || d <= 0) return; soft += (Math.min(d, .05) - soft) * .2; frame(Math.abs(d - soft) < .006 ? soft : d); // steady steps hide small timing wobble
    if (rest > 0) { rest--; return; } ts.push(d * 1000); if (ts.length === 40) { ts.sort((a, b) => a - b); pace.judge(ts[20], mode !== 'fight'); ts.length = 0; } };
  requestAnimationFrame(loop);
});
{ const plain = G.fights.live; G.fights.use({open, live:(o, send) => S.manual ? plain(o, send) : live(o, send)}); }
}
}
