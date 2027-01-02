// A fight between two players, played by hand in the living world. combat.js owns every rule. This file sends it your inputs, reads its log and draws.
// It borrows the world from stage.js for as long as the fight lasts, and plugs into G.fights.open(spec) (see fights.js for the spec and the result).
{
const G = globalThis.WI, S = G.stage, K = globalThis.Combat; if (S && S.on && S.lend && K && globalThis.Slots && globalThis.Wear) {
const T = THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), plain = G.fights.open; // YD: the rules count in yards, the picture in metres
const rnd = (a, b) => a + Math.random() * (b - a), esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c]);
const snd = (...a) => { if (S.sound) Sound.play(...a); }, heat = v => Sound.heat(S.sound ? v : 0);

// ---------- what has been explained on this device, and the screen where you choose your buttons ----------
const mem = k => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (x) { return {}; } }, keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (x) {} }, know = mem('sherwood.taught');
G.fights.choose = c => new Promise(done => Slots.open(Loadout.fit(c.plan, c.cls, c.spec, c.race), L => { G.ui.order('plan', {rotation:L}).catch(x => G.ui.toast(x.message)).then(() => { if (G.ui.paint) G.ui.paint(1); done(L); }); }, c.lvl));

// ---------- bodies ----------
const HEAVY = /warrior|paladin|shaman/, made = {};
// The two bodies know different moves, so each borrows the nearest one it has
const ALT = {hero:{gutpunch:'kick', leap:'leapchop', kneel:'stagger', gloat:'win', sin1:'slice', sin2:'diag', disembowel:'valiantblow', crouch:'guard'}, foe:{valiantblow:'chop', payback:'slice', heavyblow:'kick', leapchop:'leap', guard:'dodgeB', drink:'throw', raise:'throw', finish:'disembowel', win:'gloat', stagger:'stag'}};
const has = (f, n) => !!(Fighter.ACT[f.kind][n] || Fighter.KEYED[f.kind][n]), play = (f, n, t, o) => f.play(has(f, n) ? n : ALT[f.kind][n] || 'slice', t, o);
const TYPES = {beast:'Beast', undead:'Undead', venom:'Beast', brute:'Humanoid', caster:'Humanoid', healer:'Humanoid'};
const body = (side, actor, scene) => { const kind = HEAVY.test(actor.cls) ? 'hero' : 'foe', key = side + kind; const f = made[key] || (made[key] = new Fighter(kind, scene)); f.dress(actor); if (side === 'me' || side === 'ally') f.u.uR.value.set(.34, .56, .66); else f.u.uR.value.set(.62, .3, .26); f.root.visible = true; f.stop(); f.stun = f.guarding = f.free = f.held = false; f.charm = null; f.mode = 'guard'; f.cape.first = true; f.u.uE.value.set(.42, .07, .5); return f; };

const HTML = `<div id="d-nums" aria-hidden="true"></div><div id="d-bars"><i></i><i></i></div>
<aside id="d-history" aria-label="Recent damage"></aside>
<section id="d-foe" aria-label="Enemy"><div class="nm"><b><bdi id="d-name"></bdi></b><span id="d-lvl"></span><span id="d-percent"></span></div><div class="bar"><i class="ghost"></i><i class="fill"></i></div><div class="auras" id="d-aurasB"></div><p id="d-cast"><b></b><small></small><i></i></p></section>
<button type="button" id="d-cue" class="cue" aria-label="Something moved. Turn to face it">${S.CUE}</button><div id="d-pack" role="group" aria-label="Choose a target"></div><p id="d-cc" role="status"><b></b><i></i></p><button type="button" id="d-run">Drop the bag and run</button><p id="d-call" role="status"></p><div id="d-stick" aria-hidden="true"><i></i></div>
<main id="d-pad" aria-label="Fight controls"><div id="d-row"></div><p id="d-thumb" aria-hidden="true">Drag to move</p>
<div id="d-ring"><button type="button" id="d-attack" aria-label="Attack. Hold to repeat" aria-keyshortcuts="Space J"><svg viewBox="0 0 24 24"><path></path></svg><span></span><em id="d-flow"></em><kbd aria-hidden="true">Space</kbd></button></div>
<p id="d-guide"><kbd>WASD</kbd> move · Drag to look · Wheel zoom · <kbd>Home</kbd> reset<span> · <kbd>Tab</kbd> target</span></p><p id="d-why" role="status"></p><p id="d-own"><b></b><i></i></p><div class="auras" id="d-aurasA"></div><div id="d-mine"><strong id="d-hero"></strong><div><div class="bar"><i class="ghost"></i><i class="fill"></i></div><div class="bar rage"><i class="fill"></i></div></div><b id="d-hp"></b><b id="d-resource"></b></div></main>
<button type="button" id="d-snd" aria-label="Sound"><svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9Z"/><path class="w" d="M15.5 8.500a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button>`;

// Who decides the fight. Your own device does for enemies the game made up: this wraps its rules so a server can stand in the same place (see online).
const local = spec => {
  const [a, b] = G.fights.units(spec, true); a.ctl = 'live'; a.touched = 0; a.slots = a.slots.map(k => k && K.A[k].item && !a.bag[k] ? null : k); const F = K.start(a, b, spec.seed); let n = 0;
  return {F, dt:K.STEP, loop:a.loop, slots:a.slots, get t() { return F.t; }, get over() { return F.over; }, get how() { return F.how; }, view:s => { const v = K.view(F, s, {lean:true}); v.raw = F[s]; return v; }, next() { K.step(F); return true; }, log() { const l = F.log.slice(n); n = F.log.length; return l; },
    press:k => K.press(F, 'a', k), face:id => { if (K.face) K.face(F, 'a', id); }, move:(x, z) => K.move(F, 'a', x, z), flee:() => K.flee(F, 'a'), result:() => G.fights.result(F, spec)};
};
const live = (o, send) => {
  const c = G.ui && G.ui.c, h = c && c.trip && c.trip.hunted; let base = null; try { if (h && h.foe) base = G.road.spec(c); } catch (x) {}
  const who = (v, b) => ({id:'', lvl:c ? c.lvl : 1, spec:0, gear:{}, bag:{}, ...b, name:b && b.name || v.n, cls:v.cls, race:v.race, body:v.body || b?.body, appearance:v.appearance || b?.appearance, hp:v.hp, maxHp:b && b.maxHp || v.max}), R = globalThis.FightPlayback(o, send);
  const spec = {seed:h ? Math.floor(h.until) >>> 0 : 1, kind:'ambush', place:'', look:'forest', hour:new Date().getHours(), ...base, first:o.foe.stealth ? 'foe' : 'me', me:{...who(o.you, base && base.me), spec:o.you.spec}, foe:who(o.foe, base && base.foe)};
  if(o.vessel)spec.vessel=o.vessel;
  if (o.running) spec.running = true; // already under way: no opening scene
  if (o.you.foes) Object.assign(spec, {mobs:[], rival:spec.foe, only:o.side === 'b'}); // creatures are in it too, but whoever broke in came for the player alone
  const over = open(spec, () => o.you.foes ? chase(R.M, spec) : R.M); return {picture:R.picture, end:m => { R.end(m); return over; }, close:R.close};
};
// A fight against creatures: one, or a pack, with more arriving. H runs it: {F, dt, t, over, how, next, view, log, press, target, move, flee}, the shape
// HuntLink.open gives for a fight the server also runs. here() is the same thing for a fight only this page runs. F can be replaced at any time, so nothing keeps it.
const here = spec => {
  // Party encounters use precisely the same units, roles and script as the server.
  if (spec.partySpec) {
    const F = HuntLink.begin(K, spec.partySpec), side = () => F.ally ? F.selected : 'a';
    let seen = 0;
    return {F, dt:K.STEP, get t() { return F.t; }, get over() { return F.over; }, get how() { return F.how; },
      next() { K.step(F); return true; }, view:id => K.view(F, id, {lean:true}),
      log() { const l = F.log.slice(seen); seen = F.log.length; return l; },
      select:id => K.select(F,id), press:(k,id) => side() && K.press(F,side(),k,id),
      target:id => side() && K.target(F,side(),id), move:(x,z) => side() && K.move(F,side(),x,z),
      face:id => K.face(F,'a',id), flee:() => K.flee(F,'a')};
  }
  const [a] = G.fights.units({...spec, foe:spec.me, first:'none'}, true); a.ctl = 'live'; a.touched = 0; a.manualOnly = spec.me.manualOnly; a.stealth = false; a.hp = Math.max(1, Math.round(a.max * Math.min(1, (spec.me.hp || spec.me.maxHp) / spec.me.maxHp))); if (spec.me.res != null) { if (a.C.shapes) a.mana = spec.me.res; if (a.resName === 'Mana') a.res = spec.me.res; } a.slots = a.slots.map(k => k && K.A[k].item && !a.bag[k] ? null : k);
  const mob = m => K.mob(m.type, m), F = K.hunt(a, spec.mobs.map(mob), spec.seed, {adds:(spec.adds || []).map(x => ({...x, mob:mob(x.mob)})), cues:spec.cues || [], help:(spec.help || []).map(mob)}); let n = 0;
  if(spec.field)F.terrainAnchor=spec.field;
  if(spec.field&&spec.opening)K.openHunt(F,spec.opening);
  return {F, dt:K.STEP, get t() { return F.t; }, get over() { return F.over; }, get how() { return F.how; }, next() { if(spec.field&&!F.over)G.road.soloContacts(G.ui.c,F,K); K.step(F); return true; }, view:s => K.view(F, s, {lean:true}), log() { const l = F.log.slice(n); n = F.log.length; return l; },
    press:(k, id) => K.press(F, 'a', k, id), target:id => K.target(F, 'a', id), face:id => { if (K.face) K.face(F, 'a', id); }, move:(x, z) => K.move(F, 'a', x, z), flee:() => K.flee(F, 'a')};
};
// What the screen sees of it. view('b') is whoever you are aiming at, foes() is everybody you can see. swap() lets a server take over halfway, when an enemy player joins.
const chase = (H, spec) => {
  let v = null, priest = null, last = null, kit = H.F ? H.F.a : H, far = H.F ? null : H, shut = null;
  const look = () => v || (v = H.view('a')), partner = () => priest || (priest = H.view('p'));
  const focused = () => H.F?.ally && H.F.selected === 'p' ? partner() : look();
  const foes = () => (focused().foes || []).filter(f => !f.stealth);
  const stale = f => (...x) => { const seq = f(...x); v = priest = null; return seq; };
  return {pack:true, get F() { return H.F; }, get live() { return !!far; }, get ack() { return H.ack; }, get predict() { return H.predict; }, get rate() { return H.rate; }, get shared() { return !!far || !!H.shared; }, get dt() { return H.dt; }, get loop() { return H.F?.selected === 'p' ? H.F.ally.loop : kit.loop; },
    get slots() { return H.F?.selected === 'p' ? H.F.ally.slots : kit.slots; },
    select:stale(id => H.select(id)), get t() { return H.t; }, get over() { return H.over; }, get how() { return H.how; }, foes,
    view(s) {
      if (s === 'a') { const a = look(); if (H.F) a.raw = H.F.a; return a; }
      if (s === 'p') { const p = partner(); p.raw = H.F.ally; return p; }
      const a = focused(), l = foes(); return last = l.find(f => f.id === a.target) || l[0] || last; },
    next() { this.view('b'); const r = H.next(); v = priest = null; return r; }, log:() => H.log(), press:stale((k, id) => H.press(k, id)), aim:stale(id => H.target(id)), face:stale(id => { if (H.face) H.face(id); }), move:(x, z, manual) => H.move(x, z, manual), flee:() => H.flee(),
    swap(R) { H = far = R; v = priest = null; if (R.onclose && shut) R.onclose(shut); }, onclose(f) { shut = f; if (H.onclose) H.onclose(f); },
    result() { if (far) return far.result(); const F = H.F, win = F.over === 'a', got = K.result ? K.result(F) : {}; return {...got, win, how:win ? 'win' : F.how === 'clear' ? 'fled' : F.how === 'escaped' ? 'dropped' : 'lose', hp:F.a.hp > 0 ? Math.max(1, Math.round(F.a.hp / F.a.max * spec.me.maxHp)) : 0, res:F.a.C.shapes ? F.a.mana : F.a.res, secs:F.t, F}; }};
};
const open = (spec, make = local) => S.manual && !spec.mobs ? plain(spec) : new Promise(done => {
  const root = document.createElement('div'); root.id = 'duel'; root.className = 'cine' + (spec.mobs ? ' pack' : ''); root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', `Fight against ${spec.foe.name}`); root.innerHTML = HTML; document.body.append(root); document.documentElement.classList.add('fighting');
  const $ = id => root.querySelector('#d-' + id), offs = [], on = (el, k, f, o) => { el.addEventListener(k, f, o); offs.push(() => el.removeEventListener(k, f, o)); };
  const calm = S.calm;
  // The field uses real atlas metres. The ordinary duel keeps its legacy
  // staging scale. Both map actors, cues and thrown items through this frame.
  const field=spec.mobs && spec.field,vessel=spec.vessel,YD=field||vessel ? .9144 : 1.12;
  const fieldCamera=field&&G.explore.sharedCamera(G.ui.c);
  let freeCamera=null, mouse=null, zoom=1;
  const desktopFight=matchMedia('(min-width:1100px) and (min-height:650px)');
  if(matchMedia('(pointer:fine)').matches)$('thumb').textContent='Drag to look · WASD to move';
  if(field)root.classList.add('fieldDuel');
  S.pause(true); const {scene, W, FX, post, R, z:roadZ, pace:LEVELS} = S.lend(true,field), U = post.U, cam = new T.PerspectiveCamera(50, 1, .05, 120);
  let deck=vessel&&S.deckBattle(G.ui.c,vessel);
  const me = body('me', spec.me, scene), M = make(spec), pack = !!M.pack; me.dis = me.disTo = 0; const wearA = made.wearA || (made.wearA = new Wear(scene, true)); me.dye(G.CLASSES[spec.me.cls].col);
  // Everybody you fight has a record. The plain names (foe, fp, pf, wearB) always mean the one you are aiming at. A duel has just one.
  // Keep claimed residents excluded after their death animation is
  // retired. The world resumes ownership when this fight settles.
  const engaged=new Set(), arriving=new WeakMap();
  // Keep combat distances and server positions planar. Apply height only
  // to rig roots, effect anchors and the camera at their rendered positions.
  const floorY=(x,z)=>deck?deck.y:field ? G.terrain.local(field.at,x,z) : 0;
  const gy=p=>deck||field ? floorY(p.x,p.z) : Math.abs(p.x)>2.6 ? Land.hills(p.x,p.z) : 0;
  const eventPoint=(x,h,z)=>V(x,floorY(x,z)+h,z);
  const deckPoint=(p,x,z)=>{
    const a=Math.sin(deck.yaw),b=Math.cos(deck.yaw);
    return p.set(deck.x+x*b+z*a,deck.y,deck.z+z*b-x*a);
  };
  const effect=(x,h,z)=>deck?deckPoint(V(),x*YD,z*YD).setY(deck.y+h):
    eventPoint(ox+x*YD,h,spot+(z+1.5)*YD);
  const resident=v=>field && v.spawnId>1000;
  let foe, wearB, pf, fp; const recs = [], wears = made.wears || (made.wears = []), lookOf = v => v.look || G.monsterLook(v.n, TYPES[v.type]), bodyOf = (v,i) => {
    if(field){
      const spawn=resident(v)?v.spawnId:i===0&&field.spawn>1000?field.spawn:null;
      if(spawn)engaged.add(spawn);
      const key=spawn??(!field.spawn && i<spec.mobs.length?'primary:'+i:null);
      const existing=key!=null && S.claimResident(key);
      if(existing){
        arriving.set(existing,0);
        return existing;
      }
    }
    if (v.type !== 'player') { const L = lookOf(v); return Beast.take(v.leader ? {...L, size:(L.size || 1) * 1.32} : L, scene); } const f = body('foe', {race:'human', gear:{}, ...spec.rival, cls:v.cls}, scene); f.h = 1.9; f.dye(G.CLASSES[v.cls].col, spec.me.cls === v.cls); return f; };
  // Always bind companions to the fighter record, even if a creature is targeted.
  const syncPet = (wear, v) => {
    const kind = v && !v.stealth && v.pet && v.demon || null;
    if (wear.petKind !== kind) { wear.bite = 0; wear.pet(kind); }
  };
  const record = (id, v, f) => { let i = 0; while (recs.some(r => r.slot === i)) i++; const r = {id, slot:i, f, wear:wears[i] || (wears[i] = new Wear(scene)), p:{x:v.x || 0, z:v.z || 0, yaw:v.yaw || 0, px:v.x || 0, pz:v.z || 0, py:v.yaw || 0}, at:V(), last:V(), V:v, show:v.hp / v.max, dead:0, chip:null}; r.wear.clear(); syncPet(r.wear, v); recs.push(r); return r; }, aim = r => { foe = r.f; wearB = r.wear; pf = r.p; fp = r.at; aimed = r; }; let aimed = null;
  if (pack) { const vs = M.foes(); for (const [i,v] of vs.entries()) record(v.id, v, bodyOf(v,i)); aim(recs.find(r => r.id === M.view('b')?.id) || recs[0]); } else { aim(record('b', M.view('b'), body('foe', spec.foe, scene))); foe.dis = foe.disTo = 1; foe.dye(G.CLASSES[spec.foe.cls].col, spec.me.cls === spec.foe.cls); }
  const wet = !vessel && !field && /forest|night|jungle|swamp|gloom/.test(spec.look) && spec.seed % 5 < 2, day = () => W.day; W.setLook(spec.look, S.hour == null ? spec.hour : S.hour, true, field ? G.PLACE[field.at].z : null); W.settle(roadZ, null); W.storm(wet ? 1 : 0); W.update(0, roadZ, cam, true);
  const site = W.amb; let wagon = false;

  // ---------- the rules ----------
  let A0 = M.view('a'), B0 = M.view('b'); // what the rules say about you and about them, after their last step
  // Keep both bodies in their own world positions. Selecting a hero only
  // redirects inputs and the action bar. It never swaps models or moves the camera.
  const ally = M.F?.ally && spec.ally ? (() => {
    const v = M.view('p');
    const actor = {name:spec.ally.n || 'Eda', lvl:spec.ally.level || spec.me.lvl, cls:'priest', spec:0,
      race:'human', body:'female', ...spec.ally,
      gear:spec.ally.gear || {mh:'g/T/-/20/2/1',ch:'g/ch/c/20/2/2',sh:'g/sh/c/20/2/2',le:'g/le/c/20/2/1'}};
    const f = body('ally', actor, scene), wear = made.wearP || (made.wearP = new Wear(scene,true));
    f.dis = f.disTo = 0; f.dye(G.CLASSES[actor.cls].col); wear.clear();
    root.classList.add('party');
    const ring = made.allyRing || (made.allyRing = new T.Mesh(
      new T.RingGeometry(.56,.64,48).rotateX(-Math.PI/2),
      new T.MeshBasicMaterial({color:0x7fffe5, transparent:true, opacity:.95, depthWrite:false, side:T.DoubleSide})));
    ring.visible = false; scene.add(ring);
    return {f, ring, wear, V:v, at:V(), last:V(), p:{x:v.x, z:v.z, yaw:v.yaw}, show:v.hp/v.max, name:actor.name};
  })() : null;
  const active = () => ally && M.F.selected === 'p' ? ally.V : A0;
  const controls = () => !ally || !!M.F.selected;
  const locationOf = () => active() === A0 ? mp : ally.at;
  const hidden = () => !!B0.stealth, first = {a:A0.stealth, b:B0.stealth}, scale = {a:spec.me.maxHp / A0.max, p:1, b:pack ? spec.me.maxHp / A0.max : spec.foe.maxHp / B0.max}, amt = (n, side) => Math.max(1, Math.round(n * scale[side])), potion = M.slots.find(k => k && K.A[k].potion) || null;
  const BLANK = {auras:[], cc:null, form:null}; syncPet(wearA, A0);
  const rangedHero = K.CLASS[spec.me.cls].ranged || (K.CLASS[spec.me.cls].specs[spec.me.spec || 0] || [])[2] && K.CLASS[spec.me.cls].specs[spec.me.spec || 0][2].ranged; let pressed = -9, tipAt = 0, soaked = 0, mode = 'cine', acc = 0, seenLog = 0, slow = 1, slowTo = 1, stop = 0, trauma = 0, clock = 0, step = 0, q = [], stunFx = 0, zoomFx = 0, abFx = 0, dark = 1, darkTo = 0, eyesT = 0, over = false, bolt = 0, boltIn = 5, view = 0, viewTo = 0, swing = 0, hidT = 0, fly = null, tip = '', hands = false, walking = false, ended = 0, glide = null, dead = false;
  const pm = {x:0, z:0, yaw:0, px:0, pz:0, py:0}, show = {a:A0.hp / A0.max, get b() { return aimed.show; }, set b(v) { aimed.show = v; }}, spot = field ? field.z-1.5*YD : roadZ, ox=field ? field.x : 0, mp = V(ox, 0, roadZ), last = [V()]; for (const r of recs) r.at.set(0, 0, roadZ - 2.7);
  const later = (t, f) => q.push({t, f}); // runs on game time, so slow motion stretches it
  const cine = v => { mode = v ? 'cine' : 'fight'; root.classList.toggle('cine', v); };
  const flashV = V(), flash = (r, g, b) => { if (!calm) flashV.set(r, g, b); }, hit = (tr, st) => { trauma = Math.min(1, trauma + tr); if (st > .06) stop = Math.max(stop, st); }, holdTime = (s, t) => { slow = slowTo = s; later(t * s, () => { slowTo = 1; }); };

  // ---------- camera: offsets are from you, turned by `view` (the line from the enemy to you) ----------
  const C = {p:V(), l:V(), f:50, tp:V(), tl:V(), tf:50, k:3}, shot = (p, l, f, k = 3, cut) => { C.tp.set(...p); C.tl.set(...l); C.tf = f; C.k = k; if (cut) { C.p.copy(C.tp); C.l.copy(C.tl); C.f = f; } };
  let level = Math.min(2, LEVELS.length - 1); const size = () => { const w = innerWidth, h = innerHeight, pr = SceneScale(w,h,devicePixelRatio,LEVELS[level],S.resolution); R.setPixelRatio(pr); R.setSize(w, h, false); post.size(Math.round(w * pr), Math.round(h * pr)); W.size(w * pr, h * pr); cam.aspect = w / h; FX.m.uniforms.h.value = h * pr * .9; };
  let resizePending=false;
  on(window, 'resize', () => { resizePending=true; }); if (M.onclose) M.onclose(() => close());

  // ---------- words and numbers ----------
  const numbers=CombatNumbers(cam,()=>$('nums'),()=>calm);
  const num=(text,p,col,sz)=>numbers.show(text,p,sz>=44?'heavy':'',col,sz);
  const call0 = (t, sub, hold) => { const c = $('call'); c.className = ''; c.textContent = t; if (sub) { const s = document.createElement('small'); s.textContent = sub; c.append(s); } void c.offsetWidth; c.className = hold ? 'hold' : 'on'; }, uncall = () => { if ($('call').className === 'hold') $('call').className = ''; };
  const call = call0, mine = $('mine'), bars = () => {
    const hp = active() === A0 ? show.a : ally.show;
    const hero = active() === A0 ? spec.me.name : ally.name;
    if ($('hero').textContent !== hero) $('hero').textContent = hero;
    const percent = hidden() ? '' : Math.ceil(Math.max(0, show.b) * 100) + '%';
    if ($('percent').textContent !== percent) $('percent').textContent = percent;
    for (const [el, v] of [[mine.querySelector('.bar'), hp], [$('foe').querySelector('.bar'), show.b]]) for (const i of el.children) i.style.transform = `scaleX(${v})`; $('hp').textContent = Math.round(hp * (active() === A0 ? spec.me.maxHp : ally.V.max)); mine.classList.toggle('low', hp < .35); };
  const btns = Slots.build($('ring'), $('row'), wire), el = k => k === 'attack' ? $('attack') : btns.find(b => b.dataset.k === k); Slots.fill(btns, M.slots);
  const shortcuts=Slots.bindings();
  Slots.labelKeys(btns,shortcuts);
  // One thing at a time, the first time it matters, in slow motion
  const told = new Set(), teach = (id, title, sub, btn) => { if (know[id] || tip || told.has(id)) return; told.add(id); tip = id; tipAt = clock; call(title, sub, true); if (btn && el(btn)) el(btn).classList.add('hint'); if (!M.shared) slowTo = .3; }, unhint = () => { for (const b of root.querySelectorAll('.hint')) b.classList.remove('hint'); };
  const drop = () => { tip = ''; slowTo = 1; uncall(); unhint(); }, taught = id => { if (tip !== id) return; know[id] = 1; keep('sherwood.taught', know); tip = ''; slowTo = 1; uncall(); unhint(); };
  const title = r => { $('name').textContent = G.t(r.V.n || ''); $('lvl').textContent = G.t(`Level ${r.V.level}${r.V.elite ? ', elite' : ''}`); }; if (pack) title(aimed); else { const f = spec.foe, race = G.RACES[f.race]; $('name').textContent = f.name; $('lvl').textContent = G.t(`Level ${f.lvl} ${race ? G.t(race.n).replace(/ \(.*/, '') + ' ' : ''}${G.CLASSES[f.cls].n}`); }
  const POOL = {rage:'#ff8a4a,#b3301a', energy:'#ffe27a,#b38a1a', mana:'#7ab8ff,#1f57b8'};

  // ---------- bursts ----------
  const sparks = (p, n, c, sp = 5) => { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), e = rnd(-.3, 1), v = sp * rnd(.3, 1); FX.add(p.x, p.y, p.z, Math.cos(a) * v, e * v, Math.sin(a) * v, {l:rnd(.18, .6), c, s:rnd(.018, .042), g:9, dr:1.5, glow:3}); } FX.add(p.x, p.y, p.z, 0, 0, 0, {l:.14, c, s:.95, glow:.9}); };
  const gore = (p, n, d) => { for (let i = 0; i < n; i++) { const k = rnd(.2, 1.7); FX.add(p.x, p.y, p.z, d.x * k + rnd(-1, 1), rnd(-.2, 2.2), d.z * k + rnd(-1, 1), {l:rnd(.3, .75), c:[.16, .006, .01], s:rnd(.03, .1), g:7, dr:1, a:.9, gr:.6}); } FX.add(p.x, p.y, p.z, d.x * .6, .3, d.z * .6, {l:.4, c:[.1, .004, .008], s:.45, a:.5, gr:1.3, dr:2}); };
  const smoke = (p, n, c, s = .7, a = .3) => { for (let i = 0; i < n; i++) FX.add(p.x + rnd(-.3, .3), p.y + rnd(-.8, .5), p.z + rnd(-.3, .3), rnd(-.8, .8), rnd(-.1, .8), rnd(-.8, .8), {l:rnd(.7, 1.7), c, s:rnd(.5, 1) * s, a, gr:1.6, dr:1.6}); };
  const kickup = (p, n, s = 1) => {
    if(field)p=eventPoint(p.x,0,p.z); // water on a wet road, dust or snow on a dry one
    if (wet) for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), v = rnd(.3, 1.3) * s; FX.add(p.x + rnd(-.15, .15), p.y + .04, p.z + rnd(-.15, .15), Math.cos(a) * v, rnd(.6, 2) * s, Math.sin(a) * v, {l:rnd(.2, .5), c:[.3, .4, .43], s:rnd(.02, .05), a:.5, g:8}); }
    else { const c = spec.look === 'snow' ? [.5, .55, .6] : [.13, .12, .1]; for (let i = 0; i < n * .4; i++) { const a = rnd(0, 6.28), v = rnd(.2, .8) * s; FX.add(p.x + rnd(-.15, .15), p.y + .06, p.z + rnd(-.15, .15), Math.cos(a) * v, rnd(.1, .5) * s, Math.sin(a) * v, {l:rnd(.4, 1), c, s:rnd(.16, .36), a:.22, gr:1.4, dr:2.5}); } } };
  const burst = (p, c, i) => { W.burst.position.copy(p); W.burst.color.set(c); W.burst.intensity = i; }, strike = d => { if (wet) { bolt = 1; snd('groundslam', d); } };
  const nade = made.nade || (made.nade = new T.Mesh(new T.IcosahedronGeometry(.07, 1), new T.MeshStandardMaterial({color:0x33363a, metalness:.8, roughness:.4, emissive:0xff5a18, emissiveIntensity:1.6}))); nade.visible = false; scene.add(nade);
  const mark = made.mark || (made.mark = new T.Mesh(new T.RingGeometry(.86, 1, 40, 1).rotateX(-Math.PI / 2), new T.ShaderMaterial({transparent:true, depthWrite:false, side:T.DoubleSide, vertexShader:'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader:'varying vec2 p;void main(){float a=atan(p.y,p.x);float k=smoothstep(.1,.35,abs(sin(a*2.)));gl_FragColor=vec4(vec3(1.3,.32,.16)*k,k*.85);}'}))); mark.visible = false; scene.add(mark);
  // Everyone who may still turn up gets a body before the fight starts, so nobody's arrival makes the picture stumble
  const ready = pack ? [...(spec.adds || []).map(x => x.mob), ...(spec.help || [])].map(m => Beast.take(m.look || lookOf(m), scene)) : [];

  // ---------- what the engine reports ----------
  const mid = f => f.at('chest', [0, .3, .1]), up = (f, y = .4) => mid(f).add(V(0, y, 0)), dirTo = (a, b) => V(b.x - a.x, 0, b.z - a.z).normalize(), info = k => K.A[k] || {};
  // How each blow is swung: the motion and the seconds until it lands. Anything not named here gets a plain cut, and spells leave the hand.
  const MOVES = {}; for (const [m, t, ids] of [['slice', .15, 'gash hamstring wing rakingclaws spinningblades sacredstrike storm openvein stranglewire riposte talonstrike answeringblow'], ['diag', .16, 'breakarmor groundslam lava overwhelm runningkick weaselbite raggedwound claw'], ['valiantblow', .18, 'valiantblow grievousstrike bloodluststrike heavyblow maul impalingthrust markedgrave'], ['leapchop', .2, 'finishoff ravage ambush'], ['payback', .17, 'payback'], ['heavyblow', .14, 'charge cutoff rockethelmx shieldbutt shieldcrush skullrattle dbash leap'], ['chop', .14, 'lowblow pounce disarm feralbite'], ['sin1', .1, 'wickedstrike shiv phantomstrike maim'], ['stab', .15, 'backthrust tearapart deepbleed ripopen findgap bite'], ['gutpunch', .12, 'gutpunch eyejab'], ['kick', .13, 'kick pommelstrike'], ['disembowel', .1, 'disembowel'], ['raise', 0, 'warmedallion refusefall breakfree']]) for (const k of ids.split(' ')) MOVES[k] = [m, t];
  const spell = k => { const a = info(k); return !!a.spell && !a.weapon || k === 'dustmagic' || a.trinket && !a.leap && k !== 'warmedallion'; }, shoot = k => k === 'shot' || !!info(k).shot, tint = k => new T.Color(Slots.tint(k)), glow = k => { const c = tint(k); return [c.r * 1.2, c.g * 1.2, c.b * 1.2]; };
  const drink = k => !!info(k).potion || k === 'tea' || k === 'stone' || k === 'bandage', gesture = (k, f) => spell(k) || shoot(k) ? ['throw', .16] : drink(k) ? ['drink', 0] : info(k).me ? ['raise', 0] : f.hero ? [['slice', .15], ['diag', .16]][Math.random() * 2 | 0] : [['sin1', .1], ['stab', .14]][Math.random() * 2 | 0], flying = [], recOf = f => recs.find(r => r.f === f) || aimed, byId = id => recs.find(r => r.id === id) || aimed, wear = f => f === me ? wearA : f === ally?.f ? ally.wear : recOf(f).wear;
  const motion = (f, n, t, o) => { if (wear(f).now) wear(f).act('hit'); play(f, n, t, o); }, TOTEM = {manatide:[.25, .65, 1.6], ground:[.4, .9, 1.3], quakingtotem:[.7, .5, .25], clingingearthtotem:[.5, .9, .3], burningtotem:[1.4, .5, .15]}, props = [];
  const ringOut = (p, c, r = 6, n = 44, y = .25) => { y+=floorY(p.x,p.z); for (let i = 0; i < n; i++) { const a = i / n * 6.283; FX.add(p.x, y, p.z, Math.cos(a) * r * 2.6, rnd(0, .5), Math.sin(a) * r * 2.6, {l:rnd(.4, .7), c, s:rnd(.06, .13), glow:1.5, dr:3.4}); } }, pillar = (p, c, n = 30) => { const y=floorY(p.x,p.z); for (let i = 0; i < n; i++) { const an = i / n * 6.283; FX.add(p.x + Math.cos(an) * .6, y + rnd(.1, 1.7), p.z + Math.sin(an) * .6, 0, rnd(.3, 1.2), 0, {l:rnd(.4, .9), c, s:rnd(.03, .07), glow:1.6, w:2}); } };
  const prop = (k, at, end, mineE) => { const c = info(k).arm ? glow(k) : TOTEM[k], g = new T.Group(), m = new T.MeshStandardMaterial({color:info(k).arm ? 0x2b2f33 : 0x5a3b22, roughness:.8, emissive:new T.Color(...c).multiplyScalar(.25)});
    if (info(k).arm) { const r = new T.Mesh(new T.TorusGeometry(.62, .035, 6, 26).rotateX(1.571), m); g.add(r); for (let i = 0; i < 9; i++) g.add(new T.Mesh(new T.ConeGeometry(.04, .2, 4).translate(Math.cos(i * .698) * .62, .1, Math.sin(i * .698) * .62), m)); } else { g.add(new T.Mesh(new T.CylinderGeometry(.13, .16, .95, 7).translate(0, .475, 0), m), new T.Mesh(new T.CylinderGeometry(.2, .13, .22, 7).translate(0, 1.0, 0), m), new T.Mesh(new T.BoxGeometry(.52, .07, .09).translate(0, .72, 0), m)); for (const x of [-.06, .06]) g.add(new T.Mesh(new T.SphereGeometry(.028, 6, 5).translate(x, 1.0, .17), new T.MeshBasicMaterial({color:new T.Color(...c)}))); g.traverse(o => { o.castShadow = true; }); }
    g.position.set(at.x, floorY(at.x,at.z), at.z); g.rotation.y = foe.root.rotation.y + 3.1; scene.add(g); props.push({k, g, c, end, mineE, born:clock}); }, unprop = i => { const o = props.splice(i, 1)[0]; scene.remove(o.g); o.g.traverse(x => { if (x.geometry) { x.geometry.dispose(); x.material.dispose(); } }); };
  const cast = (k, A, D) => { const a = info(k), c = glow(k), from = A.at('wR', [0, .1, 0]), wind = a.me ? 1 : 1.5; burst(from, tint(k), 18); snd(a.me ? a.heal || a.hot || a.school === 'holy' ? 'holy' : 'potion' : a.school === 'nature' && a.dmg ? 'zap' : a.school === 'frost' ? 'chill' : a.school === 'fire' ? 'bomb' : 'cast', wind);
    if (k === 'pillarfire') { const p = D.root.position; ringOut(p, [1.5, .5, .12], 3.2, 40); for (let i = 0; i < 46; i++) { const q = rnd(0, 6.283), r = Math.sqrt(Math.random()) * WIDE * .8, x=p.x+Math.cos(q)*r, z=p.z+Math.sin(q)*r; FX.add(x, floorY(x,z)+.1, z, 0, rnd(2.5, 7), 0, {l:rnd(.4, .9), c:[1.5, .5, .12], s:rnd(.1, .26), glow:2, dr:1.6}); } burst(eventPoint(p.x, 1.2, p.z), 0xff7a2a, 52); snd('bomb'); hit(.45, .05); return; }
    if (a.me) return pillar(ally && (D === me || D === ally.f) ? D.root.position : A.root.position, c); if (a.near) return ringOut(A.root.position, c, a.near * .9); if (k === 'judge' || k === 'swiftverdict' || k === 'hammer' || k === 'atonement') { const p = D.root.position; for (let i = 0; i < 26; i++) FX.add(p.x + rnd(-.15, .15), (field?p.y:0) + 3.4 - i * .1, p.z + rnd(-.15, .15), 0, -6, 0, {l:.35, c, s:.14, glow:1.8}); return; }
    if (a.leech && !a.cast) { flying.push({t:0, a:from, D, c, fat:1}); return later(.2, () => flying.push({t:0, a:mid(D), D:A, c:[.4, 1.1, .35], fat:.8})); } flying.push({t:0, a:from, D, c, fat:a.dmg > 400 ? 1.9 : 1, bolt:a.school === 'nature' && !!a.dmg}); };
  // Spells that fall on a patch of ground, for as long as they are kept up. Found by name: [what falls, how fast, how wide, slant]
  const SKY = {icestorm:'ice', firefromabove:'fire', volley:'arrow', howlingstorm:'wind'}, sky = k => SKY[k], WIDE = 4.2 * YD * 1.35;
  const pour = (what, p) => { const n = what === 'wind' ? 5 : 3; for (let i = 0; i < n; i++) { const q = rnd(0, 6.283), r = Math.sqrt(Math.random()) * WIDE, x = p.x + Math.cos(q) * r, z = p.z + Math.sin(q) * r, y = field ? floorY(x,z) : Land.hills && Math.abs(x) > 2.6 ? Land.hills(x, z) : 0;
      if (what === 'wind') { FX.add(x, y + rnd(.1, 2.4), z, -Math.sin(q) * 7, rnd(0, .8), Math.cos(q) * 7, {l:.45, c:[.5, .62, .6], s:rnd(.05, .12), a:.7, glow:.8}); if (Math.random() < .03) { sparks(V(x, y + .3, z), 10, [.6, .9, 1.3], 5); burst(V(x, (field?y:0)+2, z), 0x9fd8ff, 22); snd('zap'); } continue; }
      const c = what === 'ice' ? [.55, .9, 1.4] : what === 'fire' ? [1.5, .5, .12] : [1, .9, .7], s = what === 'arrow' ? .04 : .1; for (let j = 0; j < 3; j++) FX.add(x + 1.1 + j * .06, y + 4.4 + j * .22, z, -3.2, -13, 0, {l:.34, c, s:s * (1 - j * .22), glow:what === 'arrow' ? .8 : 2}); if (Math.random() < .55) later(.33, () => { sparks(V(x, y + .08, z), what === 'arrow' ? 2 : 5, c, 2.4); if (what === 'fire' && Math.random() < .4) smoke(V(x, y + .6, z), 1, [.1, .07, .05], .6, .3); }); } };
  const beam = (f, D, k) => { const what = sky(k); if (what) return pour(what, D.root.position); const a = info(k), c = glow(k), from = f.at('wR', [0, .12, 0]), to = a.me ? f.at('chest', [0, .2, 0]) : mid(D), back = a.leech || a.burn; if (a.me) { if (Math.random() < .5) pillar(f.root.position, c, 3); return; } for (let i = 0; i < 5; i++) { const u = Math.random(), w = Math.sin(clock * 9 + u * 9) * .09; FX.add(from.x + (to.x - from.x) * u + w, from.y + (to.y - from.y) * u + w * .7, from.z + (to.z - from.z) * u, (from.x - to.x) * (back ? .9 : -.9), 0, (from.z - to.z) * (back ? .9 : -.9), {l:rnd(.12, .3), c, s:rnd(.05, .13), glow:2}); } };
  const spells = dt => { for (const [f, D] of [[me, foe], ...(ally ? [[ally.f, foe]] : []), ...recs.map(r => [r.f, ally && r.V.aim === 'p' ? ally.f : me])]) if (f.charm && f.dis < .6) { const p = f.at('wR', [rnd(-.12, .12), rnd(0, .25), rnd(-.12, .12)]); FX.add(p.x, p.y, p.z, rnd(-.3, .3), rnd(.1, .8), rnd(-.3, .3), {l:rnd(.2, .45), c:f.charm, s:rnd(.04, .1), glow:1.8}); if (Math.random() < .2) burst(p, new T.Color(...f.charm), 9); if (f.beam) beam(f, D, f.beam); }
    for (let i = props.length; i--;) { const o = props[i]; if (M.t > o.end) { unprop(i); continue; } if (Math.random() < dt * 9) FX.add(o.g.position.x + rnd(-.3, .3), o.g.position.y + rnd(.05, info(o.k).arm ? .2 : 1), o.g.position.z + rnd(-.3, .3), 0, rnd(.1, .5), 0, {l:.8, c:o.c, s:.05, glow:1.3}); o.g.scale.y = Math.min(1, (clock - o.born) * 6); }
    for (let i = flying.length; i--;) { const f = flying[i], b = mid(f.D); f.t += dt / .16; const u = Math.min(1, f.t);
      if (u === 1 && f.contacts) for (const deliver of f.contacts) deliver();
      if (f.arrow) { for (let j = 0; j < 5; j++) { const v = Math.max(0, u - j * .03); FX.add(f.a.x + (b.x - f.a.x) * v, f.a.y + (b.y - f.a.y) * v + Math.sin(v * Math.PI) * .12, f.a.z + (b.z - f.a.z) * v, 0, 0, 0, {l:.09, c:f.c, s:.045, glow:1.6}); } if (f.t >= 1) flying.splice(i, 1); continue; }
      for (let j = 0; j < (f.bolt ? 9 : 4); j++) { const v = f.bolt ? Math.random() * u : Math.max(0, u - j * .05), z = f.bolt ? .16 : .04; FX.add(f.a.x + (b.x - f.a.x) * v + rnd(-z, z), f.a.y + (b.y - f.a.y) * v + (f.bolt ? rnd(-z, z) : Math.sin(v * Math.PI) * .25), f.a.z + (b.z - f.a.z) * v + rnd(-z, z), 0, 0, 0, {l:rnd(.12, .34), c:f.c, s:rnd(.08, .17) * f.fat, glow:2.4}); } if (f.t >= 1) { sparks(b, 14, f.c, 4); burst(b, new T.Color(...f.c), 20); flying.splice(i, 1); } } };
  // Drive the bar from the selected enemy's simulation snapshot. Switching
  // targets or catching up after a delayed frame must preserve cast progress.
  const castBar = $('cast'), castTime = castBar.querySelector('small');
  let thrown = null;
  const warn0 = (name, t) => { thrown = {name, end:M.t + t, of:t}; };
  const unwarn0 = () => {
    thrown = null;
    castBar.className = '';
    castBar.firstChild.textContent = castTime.textContent = '';
    if (tip === 'kck') { tip = ''; slowTo = 1; uncall(); unhint(); }
  };
  const crushing = v => v.hp > 0 && v.cast?.ab === 'mcrush';
  const crushRange = K.A.mcrush.range[1] + K.CAST_LEEWAY;
  const castHud = left => {
    // Some remote pack views send thrown windups as events only.
    const c = B0.call > 0 ? {name:'Calling for help', left:B0.call, of:2.2} : B0.cast || B0.windup || (thrown && {...thrown, left:thrown.end-M.t});
    if (hidden() || !c || c.left <= 0 || B0.hp <= 0) {
      if (castBar.className) unwarn0();
      return;
    }
    const remaining = Math.max(0, c.left - Math.min(left,M.dt));
    const fraction = Math.min(1, remaining / Math.max(.001,c.of));
    const crush = crushing(B0), victim = ally && c.on === 'p' ? ally.V : A0;
    const outside = crush && K.dist(victim,B0) > crushRange;
    const name = c.name || Slots.name(c.ab);
    const label = crush && ally && (!controls() || victim !== active()) ?
      (victim === A0 ? spec.me.name : ally.name) + (outside ? ' · Safe' : ' · Crush') : crush ? (outside ? 'Out of reach' : 'Move beyond ' + crushRange + ' yd') : name;
    if (castBar.firstChild.textContent !== label) castBar.firstChild.textContent = label;
    const seconds = (Math.max(1,Math.ceil(remaining*10))/10).toFixed(1) + 's';
    if (castTime.textContent !== seconds) castTime.textContent = seconds;
    castBar.classList.add('on');
    castBar.classList.toggle('clear',outside);
    castBar.classList.toggle('urgent',!outside && remaining <= .7);
    castBar.lastChild.style.transform = `scaleX(${c.chan ? fraction : 1-fraction})`;
  };
  const unwarn = unwarn0, unstun = () => { if (!ally) me.stun = false; root.classList.remove('stun'); Sound.muffle(false); stunFx = 0; if (tip === 'ins') { tip = ''; slowTo = 1; unhint(); } uncall(); }, used = id => { const b = el(id); if (b) { b.classList.add('used'); b.classList.remove('hint'); } };

  // What to say when the enemy does something that changes your plan
  const note = k => { const a = info(k), b = a.buff || {}; return b.immAll ? 'Nothing works on them until it fades' : b.immPhys ? 'Weapons can’t hurt them' : b.dodge >= .25 ? 'They’re dodging. Hold your big hits' : b.inp < .5 ? 'They’re shrugging off damage' : b.thorns > 100 ? 'Every hit hurts you back' : b.refl ? `The next ${b.refl} spell comes back at you` : b.ground ? 'It swallows your next spell' : b.out > 1 || b.outPhys > 1.15 || b.outMagic > 1.1 || b.crit > .3 || b.haste > 1.25 ? 'Their burst is coming' : (a.next || {}).instant ? 'Their next spell is instant' : ''; };
  const breaks = kind => { const s = active().slots.filter(x => x && x.can && (info(x.id).frees || []).includes(kind) && !(info(x.id).use && !info(x.id).use.includes(kind) && !info(x.id).brk)); return (s.find(x => x.id !== 'warmedallion') || s[0] || {}).id; };
  // Events from every creature share side b. Match a hit to the actor and
  // action that launched it, never to a previous swing or another creature.
  const contacts = new Map();
  const atContact = (e, actor, fn) => {
    const action = contacts.get(actor);
    if (!action || action.time !== e.t || (e.ab && action.ab !== e.ab)) return fn();
    if (action.flight) {
      // A player can change targets during a cast. The first confirmed hit
      // identifies the original victim even if the castEnd has no target.
      if (e.k === 'hit' && e.on != null && !action.aimed) {
        action.flight.D = byId(e.on).f;
        action.aimed = true;
      }
      (action.flight.contacts ||= []).push(fn);
    }
    else if (action.delay > 0) later(action.delay, fn);
    else fn();
  };
  const event = e => {
    const firstFlight = flying.length;
    let delay = 0;
    const friend = ally && e.who === 'p', mineE = e.who === 'a' || friend;
    const player = friend ? ally.V : A0;
    const R1 = pack ? byId(mineE ? e.on ?? player.target : e.id) : aimed, foe = R1.f;
    const A = friend ? ally.f : mineE ? me : foe;
    const D = e.victim ? byId(e.victim).f : ally && e.on === 'p' ? ally.f :
      ally && e.on === 'a' ? me : mineE ? foe : ally && R1.V.aim === 'p' ? ally.f : me;
    const name = Slots.name(e.ab), a = info(e.ab), own = mineE ? player : R1.V;
    const main = R1 === aimed, warn = main ? warn0 : () => {}, unwarn = main ? unwarn0 : () => {};
    const call = mineE || main || /^(join|run|help)$/.test(e.k) ? call0 : () => {};
    switch (e.k) {
      case 'use': {
        if (shoot(e.ab)) { if (!A.act || e.ab !== 'shot') motion(A, 'throw', .1, {after:1.6}); snd('bow1'); flying.push({t:0, a:A.at('wR', [0, .1, .2]), D, c:e.ab === 'shot' ? [1, .95, .8] : glow(e.ab), arrow:1}); break; }
        if (a.disappearx || a.sneak || a.shift) break;
        if (e.ab === 'pet' || a.pet || a.petOnly) { wear(A).snap(); snd('roar'); if (!a.me && a.dmg == null) flying.push({t:0, a:V(...(wear(A).petAt || A.root.position).toArray()).add(V(0, .9, 0)), D, c:glow(e.ab), fat:1}); if (!mineE && a.cc) call(name); break; }
        if (a.arm) { play(A, 'kneel', 0, {speed:1.6}); later(.35, () => A.stop()); const p = A.root.position; for (let i = props.length; i--;) if (props[i].mineE === mineE && info(props[i].k).arm) unprop(i); prop(e.ab, {x:p.x, z:p.z}, M.t + 20, mineE); snd('guard'); break; }
        if (TOTEM[e.ab]) { motion(A, 'raise', 0, {after:1.2}); const y = A.root.rotation.y, p = A.root.position, q = e.ab === 'burningtotem' || e.ab === 'clingingearthtotem' ? .8 : -.7; prop(e.ab, {x:p.x + Math.cos(y) * q + Math.sin(y) * .5, z:p.z - Math.sin(y) * q + Math.cos(y) * .5}, M.t + (a.buff ? a.buff.dur : a.dot ? a.dot[1] : a.slow[1]), mineE); snd('thud'); if (a.near) ringOut(p, TOTEM[e.ab], a.near * .9); if (!mineE && note(e.ab)) call(name, note(e.ab)); break; }
        let [n, t] = MOVES[e.ab] || gesture(e.ab, A); if (e.ab === 'wickedstrike' && (swing ^= 1)) { n = 'sin2'; t = .09; } if ((e.ab === 'lowblow' || e.ab === 'ambush' || e.ab === 'pounce') && M.t < 3) { n = 'leap'; t = .05; }
        const direct=mineE && t>0 && !a.me && !spell(e.ab) && !a.cast && !a.thrown && !a.leap && n!=='leap' && n!=='leapchop';
        if(direct)t=A.strikeLead(has(A,n)?n:ALT[A.kind][n]||'slice',t);
        if (spell(e.ab)) cast(e.ab, A, D); motion(A, n, t, {after:1.1,direct}); delay = t; if (!spell(e.ab) && !a.me) { A.trR.on = .36; if (!A.hero) A.trL.on = .36; }
        if (t && !spell(e.ab)) snd(/^(spinningblades|cleave|swipe|leapchop)$/.test(e.ab) ? 'sweep' : /^(kick|shieldbutt|charge|pommelstrike|cutoff|leap|dbash|shieldcrush|skullrattle)$/.test(e.ab) ? 'kick' : 'whoosh', A.hero ? rnd(.85, 1.15) : rnd(1.4, 1.8));
        if (a.leap) { zoomFx = .1; kickup(A.root.position, 20, 1.6); if (mineE) call(name); } if (!a.spell && a.near) { snd('roar'); ringOut(A.root.position, a.cc ? [.6, .2, .9] : [1, .75, .4], a.near * .9); } if (/^(spinningblades|cleave|swipe)$/.test(e.ab)) ringOut(A.root.position, [1, .85, .6], 2, 30, 1);
        if (e.ab === 'shortjump' || e.ab === 'leapback' || e.ab === 'glide') { const p = A.root.position; sparks(V(p.x, 1, p.z), 40, glow(e.ab), 5); zoomFx = mineE ? .12 : 0; for (const q of [.12, .26]) later(q, () => sparks(mid(A), 18, glow(e.ab), 3)); }
        if (a.brk || a.frees && A.stun) { snd('warmedallion'); const p = A.at('wR', [0, .5, 0]), c = e.ab === 'warmedallion' ? [.5, .82, 1] : glow(e.ab); burst(p, new T.Color(...c), 46); flash(.12, .2, .28); for (let i = 0; i < 40; i++) { const q = i / 40 * 6.283; FX.add(A.root.position.x, 1, A.root.position.z, Math.cos(q) * 5, rnd(-.2, .4), Math.sin(q) * 5, {l:rnd(.4, .7), c, s:.07, glow:1.6, dr:3}); } if (mineE) { if (tip === 'ins') taught('ins'); call('Free'); } else call(name, 'They break free'); }
        else if (!mineE && note(e.ab)) { snd('warnBlock'); call(name, note(e.ab)); } else if (mineE && (a.buff || a.next) && !a.spell && (a.cd || 0) >= 60) { snd('roar'); A.flash.set(.5, .2, .06); call(name); }
        break; }
      case 'cast': { const t = e.end - M.t; if (e.ab === 'mcrush') { call0(name, 'Interrupt it, stun it or step away', false); snd('warnDodge', t); snd('roar'); A.flash.set(.7, .1, .03); ringOut(A.root.position, [1.5, .25, .08], 3.4, 40); if (R1.chip) buzz([20, 40, 20]); } motion(A, a.me && !a.spell ? 'drink' : 'throw', e.chan ? .3 : t, {after:e.chan ? .02 : 1}); A.charm = glow(e.ab); A.beam = e.chan ? e.ab : null; snd(e.chan && a.dmg ? 'dread' : 'disappearx'); if (!mineE) { snd('warnBlock'); const s = active().slots.find(x => x && x.can && x.lit && (info(x.id).kick || info(x.id).cc && !info(x.id).cast)); if (main && s && t > .8 && a.spell) teach('kck', `They’re casting ${name}`, `${Slots.name(s.id)} stops it`, s.id); } break; }
      case 'castEnd': { const was = A.beam; A.charm = A.beam = null; if (!mineE) unwarn(); if (was) { A.stop(); break; } if (info(e.ab).shot) { snd('bow1'); flying.push({t:0, a:A.at('wR', [0, .1, .2]), D, c:[1, .8, .4], arrow:1}); break; } cast(e.ab, A, D); if (a.pet) wear(A).snap(); break; }
      case 'windup': {
        const t = e.end - M.t; if (a.thrown) { motion(A, 'throw', .26); later(.24, () => { const to = own.raw && own.raw.wind ? own.raw.wind.spot : {x:mineE ? pf.x : pm.x, z:mineE ? pf.z : pm.z}; fly = {t:0, d:Math.max(.1, t - .24), a:A.at('fR', [0, -.3, 0]), b:effect(to.x,.1,to.z)}; nade.visible = true; }); if (mineE) { taught('hid'); } else warn(name, t); }
        break; }
      case 'windStop': case 'castStop': A.charm = A.beam = null; A.stop(); if (a.thrown) { nade.visible = false; fly = null; } if (!mineE) unwarn(); else if (e.why === 'moved') num('Cancelled', up(A), '#cfd8d2', 22); break;
      case 'hit': if (e.ab === 'pet') wear(A).snap(); // fall through
      case 'miss': case 'block': atContact(e, e.k === 'block' ? D : A, () => land(e, mineE, A, D)); break;
      case 'item': if (mineE) { if (a.potion) taught('pot'); if (M.slots.includes(e.ab)) used(e.ab); } else if (a.potion) call(name, 'They drink'); break;
      case 'cc': atContact(e, D, () => { if (over) return; const kind = e.kind; if (K.HARD.includes(kind)) { A.stop(); A.stun = kind === 'stun' || kind === 'blind' || kind === 'sleep' || kind === 'incap'; snd(kind === 'turnsheep' ? 'sheep' : kind === 'fear' ? 'dread' : kind === 'charm' ? 'holy' : e.ab === 'trap' ? 'chill' : 'thud');
          if (mineE && (!ally || M.F.selected === e.who)) { root.classList.add('stun'); if (kind !== 'turnsheep') Sound.muffle(true); if (!stunFx) { zoomFx = .06; abFx = .012; } stunFx = kind === 'turnsheep' ? .45 : 1; const b = breaks(kind); if (e.sec > 1.6 && b) teach('ins', '', `${Slots.name(b)} breaks it${b === 'warmedallion' ? '. You only get one' : ''}`, b); } else call(Slots.KIND[kind]); }
        else { num(Slots.KIND[kind] || kind, up(A, .3), kind === 'root' ? '#9fd0ff' : '#d9b3ff', 26); snd(kind === 'root' ? /ringfrost|bittercold/.test(e.ab) ? 'chill' : 'roots' : 'snuff'); } }); break;
      case 'stun': break;
      case 'stunEnd': A.stun = false; if (mineE && (!ally || M.F.selected === e.who)) unstun(); break;
      case 'resist': num(e.why === 'dr' ? 'Immune' : 'Resisted', up(A), '#cfd8d2', 24); break;
      case 'locked': num('Interrupted', up(A), '#ffd873', 30); snd('parry'); sparks(A.at('wR', [0, .1, 0]), 26, [1, .8, .35], 5); break;
      case 'slow': atContact(e, D, () => num('Slowed', up(A, .3), '#9fd0ff', 20)); break;
      case 'form': { const f = e.form; if (A.act && !A.act.hold) A.stop(); if (f && !/battle|defensive|berserker/.test(f)) { snd(f === 'shadow' ? 'dread' : 'roar'); if (!mineE) call(T0(CombatNames.form[f])); } else if (f && !mineE) num(T0(CombatNames.form[f]), up(A, .5), '#cfd8d2', 18); break; }
      case 'unravelenemy': num('Dispelled', up(A), '#fff0b8', 24); snd('unravelenemy'); sparks(mid(A), 20, [1.1, 1, .7], 4); break;
      case 'auraEnd': if (TOTEM[e.ab]) for (let i = props.length; i--;) if (props[i].mineE === mineE && props[i].k === e.ab) unprop(i); break;
      case 'trap': for (let i = props.length; i--;) if (props[i].mineE === mineE && info(props[i].k).arm) { const o = props[i]; sparks(V(o.g.position.x, .3, o.g.position.z), 40, o.c, 7); burst(V(o.g.position.x, .6, o.g.position.z), new T.Color(...o.c), 30); unprop(i); } snd(e.ab === 'firetrapx' ? 'bomb' : 'chill'); hit(.4, .06); call(name, mineE ? 'They walked into it' : 'You walked into it'); break;
      case 'petOff': num(e.offered ? 'Offered' : 'Banished', up(A, .6), '#d9b3ff', 24); break;
      case 'shieldBroke': num('Shield broken', up(A, .5), '#bfe9ff', 20); snd('snuff'); sparks(mid(A), 16, [.6, .85, 1.1], 4); break;
      case 'stealthIn': A.disTo = mineE ? .3 : 1; smoke(mid(A), 24, [.045, .03, .07], .9, .5); snd('disappearx'); if (!mineE) { hidT = 0; unwarn(); play(foe, 'crouch'); heat(.2); darkTo = .75; boltIn = 1.7; const g = M.slots.find(k => k && (info(k).thrown || info(k).sees)); if (!know.hid && g && M.t > 3) teach('hid', 'They’re gone', `${wet ? 'Watch the puddles' : 'Watch the dust'}. ${Slots.name(g)} flushes them out`, g); else call('They’re gone'); } break;
      case 'stealthOut': A.disTo = 0; if (!mineE) { foe.dis = Math.min(foe.dis, .6); darkTo = 0; heat(1); if (M.t > 3) { play(foe, 'leap', .06); foe.trR.on = .4; snd('ambush'); zoomFx = .09; } if (tip === 'hid') taught('hid'); } break;
      case 'boom': { nade.visible = false; fly = null; if (!mineE) unwarn(); const p = effect(e.x,.5,e.z); snd('bomb'); flash(1.1, .65, .28); burst(p, 0xff8a35, 48); sparks(p, 60, [1, .5, .16], 10); smoke(p, 16, [.14, .11, .09], 1.1, .4); kickup(p, 26, 2.4); hit(.9, .08); zoomFx = .1; break; }
      case 'heal': { const big = e.amt * scale[e.who] > spec.me.maxHp * .07; later(a.potion ? .45 : 0, () => { if (big) { snd(a.potion || e.ab === 'stone' ? 'potion' : 'holy'); burst(mid(A), 0x67ff6a, 16); pillar(A.root.position, [.35, 1, .32], 26); } if (e.amt > 4) num('+' + amt(e.amt, e.who), up(A), '#8bec77', big ? 38 : 19); if (friend) ally.show = e.hp / own.max; else if (mineE) show.a = e.hp / own.max; else R1.show = e.hp / own.max; bars(); }); break; }
      case 'flee': if (mineE) { me.stop(); call(ally ? 'Fall back together' : 'Run!', ally ? 'Make it to the road' : 'They’re after the bag now'); } else call('They’re running'); break;
      case 'cue': notice(e); break;
      case 'gaveUp': if (R1.id === e.id) { R1.dead = .001; R1.f.disTo = 1; R1.show = 0; if (R1.chip) R1.chip.classList.add('dead'); } break;
      case 'cueEnd': if (cue && cue.id === e.id) { if (cue.faced) call('Nothing there'); uncue(); } break;
      case 'faced': break;
      case 'ambush': uncue(); call0('Ambush', e.n || ''); snd('ambush'); zoomFx = .1; hit(.6, .05); break;
      case 'join': {
        if (R1.id !== e.id) break;
        // An already visible resident has its own health plate. Give it
        // a brief local accent and leave unrelated ambush warnings alone.
        if (resident(R1.V)) {
          snd('dread');
          if(!calm)burst(mid(foe),0xff7438,10);
          break;
        }
        const saw=cue && cue.faced, p=R1.V.type==='player';
        uncue();
        call(e.denied ? 'You caught them creeping' : saw ? 'You saw it coming' : p ? 'Ambush' : 'Another one', p ? R1.V.n || '' : G.t(R1.V.n || ''));
        snd('dread'); hit(.3, 0); burst(mid(foe), 0xff5a3a, 20);
        break;
      }
      case 'call': call0('Calling for help', 'Stun or finish the ' + G.t(R1.V.n || 'runner')); snd('warnBlock'); break;
      case 'run': R1.runs = true; call('Going for help', `Slow, stun or finish the ${G.t(R1.V.n || 'runner')}`); snd('warnBlock'); break;
      case 'help': R1.runs = false; call('It brought help', '', false); snd('dread'); break;
      case 'target': break;
      case 'death': if (pack && !mineE) { fell(R1); break; } // fall through
      case 'escaped': over = true; finish(); break;
    }
    if (e.k === 'use' || e.k === 'castEnd') {
      contacts.set(A, {ab:e.ab, time:e.t, delay, flight:flying[firstFlight]});
    }
  }, T0 = G.t;
  let fallen = 0;
  // Something moved. A sound and a shape on the side it came from, the same whatever it turns out to be. Tapping that side turns you to it.
  let cue = null; const cueEl = $('cue'), cv = V(), cueAt = () => cv.set(ox + cue.x * YD, 0, spot + (cue.z + 1.5) * YD);
  const shade = made.shade || (made.shade = new T.Mesh(new T.PlaneGeometry(1.5, 2.3).translate(0, 1.05, 0), new T.ShaderMaterial({transparent:true, depthWrite:false, uniforms:{a:{value:0}, t:{value:0}}, vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader:'varying vec2 u;uniform float a,t;void main(){vec2 p=(u-.5)*vec2(1.5,2.3);p.x+=sin(p.y*5.+t*3.)*.03;float d=min(length((p-vec2(0.,.62))*vec2(1.,.85))-.17,max(length((p-vec2(0.,-.35))*vec2(1.,.42))-.36,-1.));float k=1.-smoothstep(-.12,.12,d);float e=smoothstep(.03,.012,length(vec2(abs(p.x)-.06,p.y-.64)));gl_FragColor=vec4(mix(vec3(.004,.008,.01),vec3(1.1,.95,.7),e*.8),k*a*smoothstep(-1.1,-.5,p.y));}'}))); shade.visible = false; scene.add(shade);
  const sideOf = p => { const x = p.x - mp.x, z = p.z - mp.z, c = Math.cos(view), s = Math.sin(view); return x * c - z * s; }; // more than nothing: to your right
  const notice = e => { cue = {id:e.id, x:e.x, z:e.z, t:0, d:Math.max(.5, e.end - M.t), faced:0}; cueAt(); cue.side = sideOf(cv) < 0 ? -1 : 1; snd('rustle', cue.side); kickup(cv, 14, 1.3); if (navigator.vibrate) navigator.vibrate(18); cueEl.className = 'cue on ' + (cue.side < 0 ? 'left' : 'right'); teach('cue', 'Something moved', 'Tap that side to face it', null); };
  const uncue = () => { cue = null; cueEl.className = 'cue'; if (tip === 'cue') drop(); }, face = () => { if (!cue || cue.faced || !live()) return false; cue.faced = clock; taught('cue'); cueEl.className = 'cue'; M.face(cue.id); cueAt(); snd('whoosh', .7); return true; };
  const watch = dt => { shade.visible = !!cue && live(); if (!cue) return; cue.t += dt; cueAt(); if (cue.t > cue.d + 1.6) return uncue(); const u = Math.min(1, cue.t / .5); shade.position.set(cv.x, gy(cv), cv.z); shade.rotation.y = Math.atan2(cam.position.x - cv.x, cam.position.z - cv.z); shade.material.uniforms.a.value = u * .92; shade.material.uniforms.t.value = clock; if (Math.random() < dt * 14) FX.add(cv.x + rnd(-.8, .8), shade.position.y + rnd(.1, 1.2), cv.z + rnd(-.8, .8), rnd(-1, 1), rnd(.3, 1.5), rnd(-1, 1), {l:rnd(.5, 1.1), c:[.1, .13, .06], s:rnd(.03, .07), a:.8, g:2, w:3}); if (!field && cue.faced) viewTo = Math.atan2(mp.x - cv.x, mp.z - cv.z); };
  // One of a pack goes down. The body lies there for a moment, then fades.
  const fell = r => { if (r.dead) return; fallen++; r.dead = .001; r.show = 0; r.f.charm = r.f.beam = null; r.f.stun = r.f.held = false; r.f.vel.set(0, 0, 0); play(r.f, 'die'); snd('finish'); gore(mid(r.f), 22, dirTo(mp, r.at)); later(.35, () => { snd('thud'); kickup(r.at, 16, 1.4); }); if (r.chip) r.chip.classList.add('dead'); hit(.35, .06); };
  // Who is in the fight now, and who you are aiming at
  const muster = () => { const visible = M.foes(); for (const v of visible) { let r = recs.find(r => r.id === v.id); if (!r) { r = record(v.id, v, bodyOf(v));
      if(resident(v)){
        r.at.set(ox+v.x*YD,0,spot+(v.z+1.5)*YD);
        r.last.copy(r.at);
        r.f.root.position.copy(r.at);
        if(field)r.f.root.position.y=gy(r.at);
        if(!arriving.has(r.f))r.f.root.rotation.y=v.yaw;
        r.f.dis=0;
      } else r.f.dis=1;
      r.f.disTo=0; chipFor(r); } r.V = v; syncPet(r.wear, v); if (v.hp <= 0) fell(r); }
    for (let i = recs.length; i--;) { const r = recs[i]; if (r.wear.petKind && !visible.some(v => v.id === r.id)) syncPet(r.wear, null); if (r.dead && r.dead > 2.4 && r !== aimed) { r.wear.clear(); if (r.f.wild) Beast.give(r.f); else r.f.root.visible = false; if (r.chip) { r.chip.remove(); r.tag.remove(); } recs.splice(i, 1); } }
    const t = recs.find(r => r.id === active().target); if (t && t !== aimed) { aim(t); title(t); unwarn(); bars(); } };
  const land = (e, mineE, A, D) => {
    const p = mid(D), d = dirTo(A.root.position, D.root.position), hurtSide = D === me ? 'a' : D === ally?.f ? 'p' : 'b';
    if (e.k === 'miss') { num({range:'Out of reach', dodge:'Dodged', parry:'Parried', miss:'Missed', immune:'Immune', grounded:'Grounded', reflected:'Reflected'}[e.why] || 'Missed', p.add(V(0, .35, 0)), mineE ? '#cfd8d2' : '#bfe9ff', mineE ? 24 : 32); if (e.why === 'parry') { sparks(D.at('wR', [0, .5, 0]), 20, [1, .78, .4], 6); snd('parry'); play(D, 'guard', 0, {speed:1.6}); } else if (e.why === 'dodge') play(D, 'dodgeB', 0, {speed:1.2}); else if (e.why === 'reflected' || e.why === 'grounded') { snd('unravelenemy'); sparks(p, 24, [.6, .9, 1.2], 6); } return; }
    if (e.k === 'block') { const h = A.at('wL', [0, .05, .12]); sparks(h, 14, [1, .7, .35], 4); snd('guard'); play(A, 'guard', 0, {speed:1.4}); return; } // here A is the one holding the shield
    const big = e.crit && e.dmg > 90 || e.dmg > 260, a = info(e.ab), dot = !!a.dot && e.dmg < 60 || !!a.chan || /^(thorns|touch|stormshield|galerage)$/.test(e.ab); if (e.hp != null) { if (D === ally?.f) ally.show = Math.min(ally.show,e.hp / ally.V.max); else if (D !== me) { const r = recOf(D); r.show = Math.min(r.show, e.hp / r.V.max); } else show.a = Math.min(show.a, e.hp / A0.max); } bars(); wear(D).act('hurt'); wear(D).hitK = 1; if (!e.dmg) { if (clock - soaked > .9) { soaked = clock; num('Absorbed', p, '#bfe9ff', 20); } return; } const n = amt(e.dmg, hurtSide);
    // Use the same delayed impact and damage scale as the floating numbers.
    if (desktopFight.matches && e.ab && !hidden()) {
      const list = $('history'), row = document.createElement('div');
      const label = document.createElement('span'), amount = document.createElement('strong');
      const victim = hurtSide === 'a' ? spec.me.name : hurtSide === 'p' ? ally.name : G.t(recOf(D).V.n || spec.foe.name);
      label.textContent = Slots.name(e.ab) + ' → ' + victim;
      amount.textContent = (e.crit ? '✦ ' : '') + n;
      row.className = hurtSide === 'b' ? 'dealt' : 'taken';
      row.append(label, amount);list.append(row);
      if (list.childElementCount > 4) list.firstChild.remove();
    }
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
    const pos = dt && M.predict && M.predict();
    for (const [o, v, was, f] of [[pm, mp, last[0], me], ...(ally ? [[ally.p, ally.at, ally.last, ally.f]] : []), ...recs.map(r => [r.p, r.at, r.last, r.f])]) {
      if (o === pm && pos) v.set(ox + pos.x * YD, 0, spot + (pos.z + 1.5) * YD);
      else v.set(ox + (o.px + (o.x - o.px) * k + (o.sx || 0)) * YD, 0, spot + (o.pz + (o.z - o.pz) * k + 1.5 + (o.sz || 0)) * YD); if (o.sx || o.sz) { const f = Math.exp(-dt * 9); o.sx = Math.abs(o.sx) < .02 ? 0 : o.sx * f; o.sz = Math.abs(o.sz) < .02 ? 0 : o.sz * f; }
      // Blend only the initial turn off patrol, then follow combat yaw directly.
      if(deck){
        // Derive animation velocity from steps on the planks. The speed of
        // the vessel itself must never drive the run cycle.
        const bounds=G.road.deckBounds(deck.vessel);
        const x=T.MathUtils.clamp(v.x,-bounds.x,bounds.x);
        const z=T.MathUtils.clamp(v.z-spot-1.5*YD,-bounds.z,bounds.z);
        if(dt>0){
          const a=lerpA(o.py,o.yaw,k),dx=(x-was.x)/dt,dz=(z-was.z)/dt;
          f.vel.set(Math.cos(a)*dx-Math.sin(a)*dz,0,Math.sin(a)*dx+Math.cos(a)*dz).clampLength(0,7);
        }
        was.set(x,0,z);
        deckPoint(v,x,z);
      }
      const yaw=lerpA(o.py,o.yaw,k)+(deck?.yaw||0);
      if(arriving.has(f)){
        const left=.16-arriving.get(f);
        f.root.rotation.y=lerpA(f.root.rotation.y,yaw,Math.min(1,dt/left));
        if(dt>=left)arriving.delete(f);
        else arriving.set(f,arriving.get(f)+dt);
      }else f.root.rotation.y=yaw;
      if (!deck&&dt > 0) { const dx = (v.x - was.x) / dt, dz = (v.z - was.z) / dt, y = f.root.rotation.y; f.vel.set(Math.cos(y) * dx - Math.sin(y) * dz, 0, Math.sin(y) * dx + Math.cos(y) * dz).clampLength(0, 7); was.copy(v); } }
    if (deck || field || freeCamera || ally || cue && cue.faced) return; if (hidden()) return; if (!pack) { viewTo = Math.atan2(mp.x - fp.x, mp.z - fp.z); return; }
    // With several, look at the one you aim at but lean towards the others who are close
    let x = 0, z = 0; for (const r of recs) { if (r.dead) continue; const dx = r.at.x - mp.x, dz = r.at.z - mp.z, l = Math.hypot(dx, dz) || 1, w = (r === aimed ? 2.2 : l < 14 ? 1 : .2) / l; x += dx * w; z += dz * w; } if (Math.hypot(x, z) > .3) viewTo = Math.atan2(-x, -z); };
  // Frame the entire pair and their threats along the road. The pilot and
  // selected target never enter this calculation, so a switch cannot turn the camera.
  const partyShot = cut => {
    const c = Math.cos(view), s = Math.sin(view);
    let x0 = 0, x1 = 0, z0 = 0, z1 = 0;
    const include = p => {
      const x = (p.x-mp.x)*c - (p.z-mp.z)*s, z = (p.z-mp.z)*c + (p.x-mp.x)*s;
      x0 = Math.min(x0,x); x1 = Math.max(x1,x); z0 = Math.min(z0,z); z1 = Math.max(z1,z);
    };
    include(ally.at);
    for (const r of recs) if (!r.dead) include(r.at);
    const x = (x0+x1)*.5, z = (z0+z1)*.5, width = x1-x0+2.1, depth = z1-z0;
    const aspect = Math.max(.4,Math.min(1.45,innerWidth/innerHeight));
    const range = Math.max(6.7, width/(aspect*1.1)+depth*.19, 3.1+depth*1.08);
    // Camera pullback should not make the front line disappear into the
    // distance haze, especially on a portrait display.
    cam.userData.airScale = Math.min(1,9/range);
    return shot([x,range*.39+1,z+range*.92],[x,-range*.104,z],66,7,cut);
  };
  const follows = cut => { if (ally) return partyShot(cut); if (pack) { let D = mp.distanceTo(fp), n = 0; for (const r of recs) if (!r.dead && r !== aimed && r.at.distanceTo(mp) < 12) { n++; } const u = Math.min(1, Math.max(0, D - 3) / 9), k = Math.min(1, n / 2); return shot([.95 - u * .3, 2.55 + k * .5 - u * .2, 3.7 + k * .9 + u * .5], [.05, .45, -Math.max(1.6, Math.min(8, D * .6))], 58 + k * 5 - u * 9, 4, cut); } const D = mp.distanceTo(fp), d = Math.min(9, D), wide = Math.min(1, Math.max(0, d - 2) / 6), far = Math.min(1, Math.max(0, D - 7) / 12); shot([1.3 - wide * .4 - far * .15, 2.2 + wide * .3 - far * .3, 2.95 + wide * .7 + far * .6], [.08 + far * .25, .42 + wide * .15 + far * .2, -Math.max(1.3, d * .66)], 56 + wide * 4 - far * 15, 5, cut); };
  const sync = () => { for (const [o, f] of [[pm, A0], ...(ally ? [[ally.p, ally.V]] : []), ...recs.map(r => [r.p, pack ? r.V : B0])]) if (f.x !== undefined) Object.assign(o, {x:f.x, z:f.z, yaw:f.yaw, px:f.x, pz:f.z, py:f.yaw}); follow(1, 0); viewTo = field ? -fieldCamera.cameraYaw : ally ? Math.PI + .48 : Math.atan2(mp.x - fp.x, mp.z - fp.z); view = viewTo; last[0].copy(mp); if (ally) { ally.last.copy(ally.at); ally.f.cape.first = true; } for (const r of recs) r.last.copy(r.at); me.cape.first = foe.cape.first = true; };
  const fight = hard => { cine(false); walking = false; eyesT = 0; me.mode = 'guard'; sync(); follows(true); heat(1); if (hard) { slow = .35; C.p.multiplyScalar(1.12); zoomFx = .16; abFx = .03; trauma = 1; } slowTo = 1; };
  const clearing = v => { wagon = v; W.arena(spot - .4, v, pack ? 24 : 9.5); };
  bars();
  // Begin and end on the walking lens. Track a target change without
  // snapping the midpoint or magnifying a single frame of network jitter.
  const focus=V();
  let releaseAt=null, framing=0;
  const fieldTerrain=(dt=0)=>{
    if(!dt||calm)focus.copy(fp);
    else focus.lerp(fp,1-Math.exp(-14*dt));
    if(ended&&releaseAt===null)releaseAt=clock;
    const approach=Math.min(1,clock/.48);
    const release=releaseAt===null?1:Math.max(0,1-(clock-releaseAt)/.72);
    // Ease out of automatic framing once the player takes the camera.
    if(freeCamera)framing=calm?0:Math.max(0,framing-dt/.24);
    else framing=calm?1:approach*release;
    S.atlasCamera(cam,{x:mp.x,z:mp.z,...fieldCamera},focus,framing,dt,field.at);
    S.atlasView(G.ui.c,mp,cam,dt,field,recs.filter(r=>!r.dead&&r.f.dis<.97).map(r=>r.at),engaged,M.t||0);
  };
  if(deck){
    dark=0;size();
    me.dis=me.disTo=A0.stealth?.3:0;
    foe.dis=foe.disTo=hidden()?1:0;
    fight(false);
    if(!spec.running)snd('ambush');
  }else if(field){
    dark=0;
    for(const r of recs)r.f.dis=r.f.disTo=0;
    fight(false);
    size();
    fieldTerrain();
    if(!spec.running)snd('ambush');
  } else if (spec.running) { clearing(false); sync(); me.dis = me.disTo = A0.stealth ? .3 : 0; for (const r of recs) r.f.dis = r.f.disTo = hidden() && !pack ? 1 : 0; dark = .4; fight(false); }
  else if (pack) { // no ceremony: these happen all the time
    clearing(false); sync(); follows(true); C.p.z += 1; C.p.y += .5; for (const r of recs) { r.f.dis = 1; r.f.disTo = 0; } later(.12, () => { snd('ambush'); const t = [C.p.clone(), C.l.clone(), C.f], n = recs.length; fight(false); C.p.copy(t[0]); C.l.copy(t[1]); C.f = t[2]; call(n > 1 ? `${['', '', 'Two', 'Three', 'Four', 'Five'][n] || n} of them` : G.t(aimed.V.n || ''), spec.place && G.t(spec.place)); });
  } else if (first.b) { // cut to your face: the eyes open behind you
    clearing(spec.look === 'forest' && spec.seed % 2 === 0); me.root.rotation.y = foe.root.rotation.y = Math.PI; me.mode = 'walk'; walking = true; view = 0; mp.set(0, 0, spot + 1.4); shot([-.8, 1.62, -3], [.06, 1.36, 2], 40, .9, true); C.tp.set(-.72, 1.62, -2.55); fp.set(-.42, 0, spot + 2.6);
    later(1.1, () => { walking = false; me.mode = 'guard'; snd('step'); fp.set(-.42, 0, mp.z + 1.9); }); later(1.5, () => { eyesT = 1; snd('glint', .2); }); later(1.8, () => strike(.5));
    later(2.35, () => { foe.disTo = 0; foe.dis = .5; eyesT = 0; play(foe, 'leap', 0, {speed:.75}); foe.trR.on = .5; snd('whoosh', .6); slow = slowTo = .55; });
    later(2.6, () => { snd('ambush'); flash(2.6, 2.3, 2.1); foe.stop(); foe.dis = foe.disTo = 0; fight(true); });
  } else { // you see each other down the road, or you are the one who creeps up
    clearing(spec.look === 'forest' && spec.seed % 4 === 0); sync(); follows(true); foe.dis = 1; foe.disTo = 0; if (first.a) { me.dis = me.disTo = .3; me.u.uE.value.set(.05, .06, .11); play(me, 'crouch'); } const [x, y, z2] = C.p.toArray(); shot([x - .7, y - .7, z2 + .6], C.l.toArray(), C.f + 4, 1.1, true); C.tp.set(x, y, z2); C.tf -= 4;
    later(.5, () => { call(first.a ? 'They haven’t seen you' : spec.first === 'me' ? 'There they are' : 'They’ve found you', spec.place && G.t(spec.place)); snd('glint', .2); }); later(1.7, () => { if (!first.a) snd('ambush'); const p = C.p.clone(), l = C.l.clone(), f = C.f; fight(false); C.p.copy(p); C.l.copy(l); C.f = f; });
  }

  // ---------- how it ends ----------
  const finish = () => { if (ended) return; ended = 1; if (pack) return later(.5, () => { const r = M.result(); unwarn(); tip = ''; unstun(); uncall(); unhint(); me.charm = me.beam = null; me.stun = false; me.vel.set(0, 0, 0); cine(true); $('stick').className = ''; stick.id = null; hands = false; heat(0); let wait = 1.5;
      if (ally) {
        ally.f.charm = ally.f.beam = null; ally.f.stun = false; ally.f.vel.set(0,0,0);
        if (r.win) {
          play(me,'win'); play(ally.f,'win'); snd('win');
          call(spec.party?.chapter === 'chapel' ? 'The scout is safe' : 'Road clear','Both heroes made it',true);
        } else if (r.how === 'fled' || r.how === 'dropped') {
          call('You both got away','Heading home',true);
        } else {
          const lost = ally.V.hp <= 0;
          wait = 2.5; play(lost ? ally.f : me,'die',0,{speed:.9}); snd('lose'); darkTo = .35;
          call((lost ? ally.name : spec.me.name) + ' fell','The expedition ends here',true);
        }
      } else if (r.win) { play(me, 'win'); snd('win'); shot([1.2, 2.0, 3.5], [0, .1, -2.4], 54, 1.6); call(fallen > 1 ? 'Pack defeated' : aimed.V.leader ? 'Leader defeated' : 'Victory', spec.streak ? `${spec.streak} in a row. The next one pays ${spec.streak * 10}% more` : '', true); } else if (r.how === 'fled' || r.how === 'dropped') call('You got away', r.how === 'dropped' ? 'The bag is theirs now' : '', true); else { wait = 3; play(me, 'die', 0, {speed:.9}); snd('lose'); darkTo = .35; later(1, () => { snd('thud'); kickup(mp, 26, 1.6); call('You fell', '', true); }); shot([1.5, 1.7, 2.3], [.25, -.25, -1.7], 56, 1.1); } later(field && r.win ? .66 : wait, leave); ended = 2; });
    later(.02, () => {
    const r = M.result(), D = mp.distanceTo(fp); me.charm = foe.charm = me.beam = foe.beam = null; me.stun = foe.stun = false; unwarn(); tip = ''; unstun(); uncall(); darkTo = 0; foe.stun = foe.guarding = me.guarding = false; foe.vel.set(0, 0, 0); me.vel.set(0, 0, 0); cine(true); $('stick').className = ''; stick.id = null; stick.x = stick.y = 0; hands = false; me.disTo = foe.disTo = 0; unhint(); heat(0); let wait;
    if (M.how === 'escaped' || M.how === 'time') { shot([.4, 2.2, 3.4], [.1, .8, -4], 56, 1.1); call(r.how === 'dropped' ? 'You got away' : r.win ? 'They fall first' : r.how === 'fled' ? 'They got away' : r.how === 'draw' ? 'Nobody wins' : 'You fall first', r.how === 'dropped' ? 'The bag is theirs now' : '', true); wait = 2.4; }
    else if (r.win) { wait = 4.4; foe.stop(); play(foe, 'kneel'); me.free = foe.free = true; snd('whoosh', .5); slow = slowTo = .55; strike(1.4); const d = dirTo(fp, mp), blow = () => { const p = mid(foe); post.impact.start(p,true); play(foe, 'die'); gore(p, 40, d.clone().multiplyScalar(-1.6)); sparks(p, 30, [1, .8, .5], 7); flash(.9, .8, .7); hit(.9, .2); zoomFx = .1; snd('finish'); foe.flash.set(1, .7, .45); slow = slowTo = .28; show.b = 0; bars(); };
      if (D < 5) { glide = {t:0, from:mp.clone(), to:fp.clone().addScaledVector(d, 2.1)}; play(me, 'finish', .62); me.trR.on = 1; shot([2.75, 1.15, .4], [.15, .75, -1.45], 50, 40, true); C.tp.set(2.5, 1.0, .1); C.k = 1.2; }
      else { play(me, 'throw', .5); const k = lastShot; later(.42, () => flying.push({t:0, a:me.at('wR', [0, .1, 0]), D:foe, c:k ? glow(k) : [1, .8, .5], fat:2})); shot([1.9, 1.3, 3.4 - D], [0, .7, -D], 48, 40, true); C.tp.set(1.6, 1.15, 3.1 - D); C.k = 1.2; }
      later(.6, blow); later(.95, () => { slowTo = 1; kickup(fp, 34, 2); snd('thud'); });
      later(1.9, () => { play(me, 'win'); snd('win'); shot([1.5, 1.7, 4.2], [0, .2, -2.4], 54, 1.1, true); shot([1.0, 2.35, 3.3], [0, -.5, -2.4], 54, 1.1); call('They’re dead', '', true); }); }
    else { wait = 3.8; play(me, 'die', 0, {speed:.9}); snd('lose'); slow = slowTo = .4; later(.6, () => { slowTo = 1; }); darkTo = .35; foe.stop(); later(.5, () => play(foe, 'gloat')); later(1.3, () => { snd('thud'); kickup(mp, 26, 1.6); call('You fell', '', true); }); shot([1.5, 1.7, 2.3], [.25, -.25, -1.7], 56, 1.1); }
    later(wait, leave); ended = 2; }); };
  const leave = () => { if (ended === 3) return; ended = 3; root.classList.add('out'); setTimeout(close, field ? 140 : 430); };
  const close = () => { if (dead) return; dead = true; for (const f of offs) f(); for (const f of [me, ...(ally ? [ally.f] : []), ...recs.map(r => r.f)]) { f.root.visible = false; f.cape.mesh.visible = f.trR.mesh.visible = f.trL.mesh.visible = false; f.stop(); } scene.remove(nade); if (ally) { ally.wear.clear(); scene.remove(ally.ring); } while (props.length) unprop(0); wearA.clear(); for (const r of recs) { r.wear.clear(); if (r.f.wild) Beast.give(r.f); } for (const b of ready) Beast.give(b); if (pack) Beast.trim(); scene.remove(mark, shade); Sound.muffle(false); heat(0); G.fights.now = null; document.documentElement.classList.remove('fighting'); S.lend(false,field||vessel); S.pause(false); root.remove(); if (M.close) M.close(); done(M.result()); };
  on(root, 'pointerdown', () => { if (ended === 2 && mode === 'cine' && endAt > 1.4) leave(); }); let endAt = 0;

  // ---------- touch and keys ----------
  const stick = {x:0, y:0, id:null, ox:0, oy:0}, live = () => mode === 'fight' && !over;
  // A thin rim means the command is in flight. An acknowledgement retires it
  // even for refused actions. Only fight events can start a hit or cooldown.
  const pending = new Map();
  const press = (k, target) => {
    if (!live()) return;
    pressed = clock;
    const n = M.press(k, target);
    if (M.live && Number.isInteger(M.ack) && Number.isInteger(n)) {
      const button = el(k);
      if (button) { button.dataset.pending = ''; pending.set(button, {n, until:clock + .7}); }
    }
    if (tip === 'atk' && !know.atk) {
      // Resume normal combat immediately, but leave the explanation readable.
      know.atk=1; keep('sherwood.taught',know); slowTo=1; unhint();
      if(clock-tipAt>=4)drop();
    }
  }, buzz = n => { if (navigator.vibrate) navigator.vibrate(n); };
  // Repeat ordinary presses on the fight clock, never on a browser timer.
  // Leave the entire input buffer to a manually selected ability.
  const attacks = new Set(), attackButton = $('attack');
  let retryAt = 0;
  const releaseAttack = source => {
    if (source == null) attacks.clear(); else attacks.delete(source);
    attackButton.classList.toggle('sustained', attacks.size > 0);
  };
  const startAttack = source => {
    if (!live() || fled || !controls()) return;
    if (!attacks.size) use('attack');
    attacks.add(source);
    attackButton.classList.add('sustained');
  };
  const repeatAttack = () => {
    const hero = active();
    if (!attacks.size || fled || !controls() || M.t < retryAt || !hero.next || K.HARD.includes(hero.cc?.kind) || hero.gcd > K.QUEUE || (hero.cast || hero.windup)?.left > K.QUEUE) return;
    press('attack');
    retryAt = M.t + K.QUEUE;
  };
  // A refused press says why, unless it is about to be ready and the engine will keep it waiting
  const use = k => { if (!k || !live() || !controls()) return; retryAt = M.t + K.QUEUE + K.STEP; const bt = el(k); if (bt) { bt.classList.add('dn'); setTimeout(() => bt.classList.remove('dn'), 110); } buzz(10); if (k === 'attack') return press(k); const v = active(), s = v.slots.find(x => x && x.id === k), alt = second(k); if (alt) return press(k, alt.id); if (tip === 'kck') taught('kck'); if (s && s.why && !(s.why === 'cd' && s.cd <= K.QUEUE)) { const w = $('why'); w.textContent = Slots.why(s.why, v.cc, info(k).fin && v.cp < info(k).fin ? 'combo points' : v.resName); w.className = ''; void w.offsetWidth; w.className = 'on'; } press(k, ally && M.F.selected === 'p' && healing.has(k) ? healTo : undefined); };
  function wire(b) { const key = () => b.id === 'd-attack' ? 'attack' : b.dataset.k === 'null' ? null : b.dataset.k;
    b.type = 'button'; b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation();
      if (key() !== 'attack') return use(key());
      if (e.button !== 0 || !live()) return;
      if (e.isTrusted) b.setPointerCapture(e.pointerId);
      startAttack(e.pointerId); }); b.addEventListener('click', e => { if (e.detail === 0) use(key()); }); }
  cueEl.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); buzz(10); face(); }); cueEl.addEventListener('click', e => { if (e.detail === 0) face(); });
  for (const name of ['pointerup','pointercancel','lostpointercapture'])
    on(window, name, e => releaseAttack(e.pointerId), true);
  wire($('attack')); if (pack) $('run').textContent = ally ? 'Retreat' : 'Run for it'; $('run').addEventListener('click', () => { if (live()) { releaseAttack(); M.flee(); $('run').classList.remove('show'); } });
  $('snd').classList.toggle('off', !S.sound); $('snd').onclick = () => { G.ui.acts.sound(!S.sound); if (S.sound) heat(live() ? 1 : 0); else Sound.heat(0); $('snd').classList.toggle('off', !S.sound); };
  // Project the body on demand. A fixed offset from the nameplate misses
  // distant mobs and binds too much empty ground on phones.
  function hitBody(x,y){
    let best=null,nearest=Infinity;
    for(const r of recs){
      if(r.dead||barred(r)||r.f.dis>=.97)continue;
      // A visible nameplate uses the same click/drag and target rules as its body.
      if(desktopFight.matches&&r.tag?.style.opacity==='1'){
        const plate=r.tag.getBoundingClientRect();
        if(x>=plate.left&&x<=plate.right&&y>=plate.top-(r===aimed?24:4)&&y<=plate.bottom+4)return r;
      }
      const v=tv.copy(r.at);
      v.y=r.f.root.position.y;
      v.project(cam);
      if(v.z< -1||v.z>1)continue;
      const foot=(1-v.y)*innerHeight/2,fx=(1+v.x)*innerWidth/2;
      v.copy(r.at);v.y=r.f.root.position.y+r.f.h;v.project(cam);
      const head=(1-v.y)*innerHeight/2,h=Math.abs(foot-head);
      const dx=x-(fx+(1+v.x)*innerWidth/2)/2,dy=y-(head+foot)/2;
      const d=Math.hypot(dx,dy);
      if(d<nearest&&Math.hypot(dx/Math.max(24,.42*h),dy/Math.max(26,.63*h))<=1){
        nearest=d;best=r;
      }
    }
    return best;
  }
  const knob = $('stick'), pick = r => { if (!live() || !controls() || r.dead || r === aimed || barred(r)) return; buzz(10); M.aim(r.id); A0 = M.view('a'); if (ally) ally.V = M.view('p'); muster(); B0 = M.view('b'); snd('ready'); };
  // The pack: a button for each of them, always in the same place, and a small bar over every head
  function barred(r) { return !!spec.only && r.V.type !== 'player'; }
  function chipFor(r) { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.innerHTML = '<b></b><span><i></i></span><em></em><u></u>'; { const n = G.t(r.V.n || ''); b.firstChild.textContent = n.length > 14 ? n.split(' ').pop() : n; b.setAttribute('aria-label', barred(r) ? `${n}, not your fight` : `Target ${n}`); } if (barred(r)) { b.disabled = true; b.classList.add('barred'); } b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); pick(r); }); b.addEventListener('click', e => { if (e.detail === 0) pick(r); }); $('pack').append(b); r.chip = b; r.tag = document.createElement('i'); r.tag.className = 'tag'; r.tag.dataset.name = G.t(r.V.n || ''); r.tag.innerHTML = '<i></i>'; $('nums').append(r.tag); }
  // Spells of that kind go to somebody you are not hitting, or it would break at once
  const second = k => { const a = info(k); if (!pack || !a.cc || !/^(turnsheep|sleep|charm|incap|fear)$/.test(a.cc[0] || a.cc) || !a.range || a.range[1] < 10) return null; const l = recs.filter(r => !r.dead && r !== aimed && (k !== 'mindcontrol' || r.V.type === 'player' || r.V.kind === 'humanoid' && !r.V.elite) && !(r.V.cc && r.V.cc.left > 1.5) && r.at.distanceTo(locationOf()) < a.range[1] * YD); return l.sort((p, q) => q.V.hp - p.V.hp)[0] || null; };
  const tv = V(), tags = () => { for (const r of recs) if (r.tag) { tv.copy(r.at); tv.y = r.f.root.position.y + r.f.h + .22; tv.project(cam); const on = live() && !r.dead && !r.V.stealth && tv.z < 1 && Math.abs(tv.x) < 1; r.sx = on ? (tv.x * .5 + .5) * innerWidth : -999; r.sy = (-tv.y * .5 + .5) * innerHeight; r.tag.style.opacity = on ? 1 : 0; if (on) { r.tag.style.transform = `translate(${r.sx}px,${Math.max(118, r.sy)}px)`; r.tag.firstChild.style.transform = `scaleX(${r.show})`; r.tag.classList.toggle('mine', r === aimed); } }
    mark.visible = live() && !aimed.dead; if (mark.visible) { mark.position.set(aimed.at.x, foe.root.position.y + .05, aimed.at.z); mark.scale.setScalar((.5 + Math.min(.4, foe.h * .13)) * (1 + .04 * Math.sin(clock * 5))); mark.rotation.y = clock * .7; G.terrain.groundRing(field?.at,mark); } };
  if (pack) for (const r of recs) chipFor(r);
  const growled = v => v.auras && v.auras.find(a => a.id === 'growl' && a.left > 0);
  const packHud = () => { const to = {}; for (const x of active().slots) if (x && x.can) { const r = second(x.id); if (r && !to[r.id]) to[r.id] = x.id; } for (const r of recs) { const c = r.chip, v = r.V; if (r.dead) continue; c.classList.toggle('on', r === aimed); c.classList.toggle('behind', !(r.sx > 0)); const k = v.cast || v.windup, st = v.cc && v.cc.left > 0 ? v.cc.id : v.running || r.runs && v.running !== false ? 'run' : ''; c.children[1].firstChild.style.transform = `scaleX(${r.show})`; c.classList.toggle('casting', !!k && r !== aimed); c.classList.toggle('held', !!v.cc); c.classList.toggle('runs', st === 'run'); c.classList.toggle('calling', v.call > 0); const em = v.call > 0 ? 'Calling · ' + v.call.toFixed(1) + 's' : k?.ab === 'mheal' ? Slots.name(k.ab) + ' · ' + k.left.toFixed(1) + 's' : k ? (crushing(v) ? 'Crush ' + Math.ceil(k.left) + 's' : Slots.name(k.ab)) : v.cc ? `${Slots.KIND[v.cc.kind] || ''} ${Math.ceil(v.cc.left)}` : st === 'run' ? 'Running' : growled(v) ? 'On your pet' : ally && v.aim === 'p' ? 'On ' + ally.name : ''; if (c.children[2].textContent !== em) c.children[2].textContent = em; const m = to[r.id] || ''; if (c.dataset.m !== m) { c.dataset.m = m; c.children[3].innerHTML = m ? Slots.svg(m) : ''; } } };
  // Mouse look owns its gesture independently of movement and button holds.
  on(root,'contextmenu',e=>e.preventDefault());
  let secondTap=null;
  on(root,'pointerdown',e=>{
    if(!live()||e.target.closest('button'))return;
    if(e.pointerType==='mouse'){
      if(e.button!==0&&e.button!==2)return;
      mouse={id:e.pointerId,x:e.clientX,y:e.clientY,at:clock,buttons:e.buttons&3,heading:view,drag:false};
      root.setPointerCapture(e.pointerId);
      $('thumb').classList.add('off');
      return;
    }
    if(!controls()||secondTap)return;
    if(stick.id!==null){
      if(pack){
        secondTap={id:e.pointerId,x:e.clientX,y:e.clientY,at:clock};
        root.setPointerCapture(e.pointerId);
      }
      return;
    }
    stick.id = e.pointerId; stick.at = clock; stick.far = false; stick.ox = e.clientX; stick.oy = e.clientY; hands = true; try { root.setPointerCapture(e.pointerId); } catch (x) {} knob.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; knob.firstChild.style.transform = ''; knob.className = 'on'; $('thumb').classList.add('off'); });
  on(root, 'pointermove', e => { if (e.pointerId !== stick.id) return; let x = (e.clientX - stick.ox) / 44, y = (e.clientY - stick.oy) / 44; const l = Math.hypot(x, y); if (l > .25) stick.far = true; if (l > 1) { stick.ox += x * 44 * (1 - 1 / l); stick.oy += y * 44 * (1 - 1 / l); x /= l; y /= l; knob.style.transform = `translate(${stick.ox}px,${stick.oy}px)`; } knob.firstChild.style.transform = `translate(${x * 40}px,${y * 40}px)`; if (l < .22) x = y = 0; stick.x = x; stick.y = y; if (M.live && live()) steerStick(); });
  function mouseButtons({buttons}){
    if(!mouse)return;
    buttons&=3;
    if(buttons===mouse.buttons)return;
    const running=mouse.buttons===3;
    mouse.buttons=buttons;
    if(buttons)mouse.drag=true;
    if(buttons===1)mouse.heading=view;
    if((running||buttons===3)&&live()&&controls()){
      hands=true;stick.up=clock;steer();
    }
  }
  on(window,'mousedown',mouseButtons,true);
  on(window,'mouseup',mouseButtons,true);
  on(root,'pointermove',e=>{
    if(secondTap?.id===e.pointerId&&Math.hypot(e.clientX-secondTap.x,e.clientY-secondTap.y)>11)secondTap=null;
    if(mouse?.id!==e.pointerId||!live())return;
    mouseButtons(e);
    const pose=freeCamera||fieldCamera||{cameraYaw:-view,cameraPitch:.56};
    if(mouse.buttons&&G.explore.dragCamera(pose,mouse,e)){
      freeCamera=pose;
      view=viewTo=-pose.cameraYaw;
    }
  });
  for(const n of ['pointerup','pointercancel','lostpointercapture'])on(root,n,e=>{
    const looking=mouse?.id===e.pointerId;
    const tap=secondTap?.id===e.pointerId?secondTap:null;
    if(tap)secondTap=null;
    if(!looking&&!tap&&e.pointerId!==stick.id)return;
    const quick=n==='pointerup'&&controls()&&(looking
      ? e.button===0&&!mouse.drag&&clock-mouse.at<.3
      : tap ? clock-tap.at<.3 : !stick.far&&clock-stick.at<.3);
    if(looking){mouseButtons({buttons:0});mouse=null;}
    if (quick && cue && !cue.faced && (e.clientX - innerWidth / 2) * cue.side > 0) face(); else if (pack && quick && e.button===0) { const r = hitBody(e.clientX,e.clientY); if (r) {
      // A tap on the selected creature is one ordinary press. A different
      // creature still only changes target. Drags and warning cues take priority.
      if (r === aimed && !ally && !barred(aimed) && aimed.V.type !== 'player') {
        use('attack');
        // Input feedback only. Damage and cooldowns still come from combat events.
        if (!calm) {
          const ring=document.createElement('i');
          ring.className='tapEcho';
          ring.style.left=e.clientX+'px'; ring.style.top=e.clientY+'px';
          $('nums').append(ring);
          setTimeout(()=>ring.remove(),330);
        }
      }
      else pick(r);
    } }
    if(looking||tap)return;
    stick.id = null; stick.up = clock; stick.x = stick.y = 0; knob.className = ''; if (M.live && live()) M.move(0, 0); });
  const KEY = code=>{
    if(code==='KeyJ'||code==='Space')return 'attack';
    const key=code==='Minus'?'-':code==='Equal'?'=':/^(Digit[0-9]|Key[A-Z])$/.test(code)?code.at(-1):'';
    return key?btns[shortcuts.indexOf(key)]?.dataset.k:null;
  };
  const held = new Set(), DIR = {KeyW:[0, -1], ArrowUp:[0, -1], KeyS:[0, 1], ArrowDown:[0, 1], KeyA:[-1, 0], ArrowLeft:[-1, 0], KeyD:[1, 0], ArrowRight:[1, 0]}, steer = () => { stick.x = stick.y = 0; for (const k of held) { stick.x += DIR[k][0]; stick.y += DIR[k][1]; } if (M.live && live()) steerStick(); };
  // Lens zoom and recentering are client-only. Physical reach is unchanged.
  on(root,'wheel',e=>{
    if(!desktopFight.matches||!live()||e.ctrlKey||e.metaKey||!e.deltaY)return;
    e.preventDefault();
    const delta=Math.max(-180,Math.min(180,e.deltaY*(e.deltaMode?32:1)));
    zoom=Math.max(.75,Math.min(1.65,zoom*Math.exp(-delta*.0014)));
  },{passive:false});
  const editing='input,textarea,select,[contenteditable],dialog[open],#kit.open';
  on(document,'focusin',e=>{if(e.target.closest?.(editing))resetInput();});
  on(window, 'keydown', e => {
    if(e.repeat||!live()||e.isComposing||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||
        e.target.closest?.(editing)||document.querySelector('dialog[open],#kit.open'))return;
    if(e.code==='Home'&&desktopFight.matches){
      e.preventDefault();zoom=1;freeCamera=null;
      if(ally)viewTo=Math.PI+.48;
      if(field){
        fieldCamera.cameraPitch=.56;
        fieldCamera.cameraYaw=-Math.atan2(mp.x-fp.x,mp.z-fp.z);
        view=viewTo=-fieldCamera.cameraYaw;
      }
      return;
    }
    if (ally) {
    if (e.code === 'KeyE' && !cue) { e.preventDefault(); selectPilot(spec.party?.fixed ? spec.party.selected : M.F.selected === 'a' ? 'p' : 'a'); return; }
    if (e.code === 'Escape') { e.preventDefault(); selectPilot(null); return; }
    if (e.code === 'KeyH' && M.F.selected === 'p') { e.preventDefault(); cycleHeal(); return; }
    if (!controls()) return;
  }
  if(pack && e.code==='Tab' && !e.altKey && !e.ctrlKey && !e.metaKey &&
      !e.target.closest?.('a,button:focus-visible') && controls()){
    const choices=recs.filter(r=>!r.dead&&r.V.hp>0&&!barred(r)&&r.f.dis<.97);
    if(choices.length>1){
      e.preventDefault();
      const i=choices.indexOf(aimed),n=choices.length;
      pick(choices[i<0?(e.shiftKey?n-1:0):(i+(e.shiftKey?-1:1)+n)%n]);
    }
    return;
  }
  if(e.code==='Space'&&e.target.closest?.('button:focus-visible,a'))return;
  const k = KEY(e.code); if (cue && (e.code === 'KeyQ' || e.code === 'KeyE')) { e.preventDefault(); if ((e.code === 'KeyQ') === (cue.side < 0)) face(); } else if (k && k !== 'null') { e.preventDefault(); if (k === 'attack') startAttack(e.code); else use(k); } else if (DIR[e.code]) { e.preventDefault(); held.add(e.code); hands = true; steer(); } }); on(window, 'keyup', e => { releaseAttack(e.code); if (held.delete(e.code)) { stick.up = clock; steer(); } });
  const resetInput = (send = true) => {
    releaseAttack(); held.clear(); mouse=null; stick.id = null; stick.up = clock;
    stick.x = stick.y = 0; knob.className = ''; pressed = -9;
    if (send && live() && controls()) M.move(0, 0);
  };
  const release = () => {
    if (ally && live() && controls()) selectPilot(null); else resetInput();
  };
  on(window, 'blur', release);
  on(document, 'visibilitychange', () => { if (document.hidden) release(); });
  on(document, 'gesturestart', e => e.preventDefault());

  // ---------- the buttons and bars ----------
  let restWas = null, cpWas = 0, fled = false, nextWas = '', readyWas = false, ccWas = {}, ccOf = 1;
  // Only input ownership changes on handoff. A spell in flight belongs to its
  // original caster, and neither hero inherits the other's held keys.
  const healing = new Set(['flash','wordwarding','contritionheal','restorex','greatheal']);
  let pilot, healTo;
  const portraits = {};
  function syncPilot() {
    pilot = M.F.selected;
    resetInput(false); hands = false; retryAt = 0;
    readyWas = restWas = null; nextWas = ''; cpWas = 0; ccWas = {};
    $('attack').classList.remove('ready');
    if (tip) drop();
    stunFx = pilot && active().stun > 0 ? 1 : 0;
    root.classList.toggle('stun', !!stunFx); Sound.muffle(!!stunFx);
    Slots.fill(btns, M.slots);
    $('pad').inert = !pilot;
    root.classList.toggle('orders', !pilot);
    $('orders').setAttribute('aria-pressed', !pilot);
    $('heal').hidden = pilot !== 'p'||!['priest','paladin','shaman','druid'].includes(spec.ally.cls);
    bars();
  }
  function selectPilot(id) {
    if (!ally || !live() || fled || M.over || id === M.F.selected ||
        (id !== null && (id !== 'a' && id !== 'p' || M.F.fixed && M.F.fixed !== id))) return;
    M.select(id);
    A0 = M.view('a'); ally.V = M.view('p'); muster(); B0 = M.view('b');
    syncPilot(); hud(0); snd('ready');
  }
  function cycleHeal() {
    if (!live() || pilot !== 'p') return;
    healTo = !healTo ? 'a' : healTo === 'a' ? 'p' : undefined;
    partyHud();
  }
  const put = (el, text) => { if (el.textContent !== text) el.textContent = text; };
  function partyHud() {
    for (const id of ['a','p']) {
      const v = id === 'a' ? A0 : ally.V, b = portraits[id];
      const hp = Math.max(0, Math.ceil(100*v.hp/v.max));
      const state = v.cast ? Slots.name(v.cast.ab) + ' ' + v.cast.left.toFixed(1) :
        v.cc ? Slots.KIND[v.cc.kind] || 'Held' :
        ({attack:'Attacking', heal:'Healing', protect:'Guarding', held:'Held', dodge:'Dodging', follow:'Following',
          retreat:'Leaving', manual:'In hand'})[v.intent] || (pilot === id ? 'In hand' : 'Orders');
      if (b.getAttribute('aria-pressed') !== String(pilot === id)) b.setAttribute('aria-pressed', pilot === id);
      put(b.children[2], hp + '%');
      b.children[3].firstChild.style.transform = 'scaleX(' + hp/100 + ')';
      b.classList.toggle('low', hp < 30);
      put(b.lastChild, state);
    }
    put($('heal').firstChild, 'Heal · ' + (healTo === 'p' ? ally.name : healTo === 'a' ? spec.me.name : 'Lowest'));
  }
  const cps = $('flow'), hud = real => {
    if (pack) packHud();
    if (spec.party && $('call').firstChild?.nodeValue === 'Calling for help' &&
        !recs.some(r => !r.dead && r.V.call > 0)) {
      $('call').className = ''; $('call').textContent = '';
    }
    if (ally) partyHud();
    const v=active(), at=$('attack'), n=v.next || 'attack', left=Math.max(0,acc);
    const ready=!!v.next && !v.nextWait && v.gcd<=0 && !v.busy && !v.stun;
    const rest=!v.next && !v.busy && B0.cc && /turnsheep|incap|blind|sleep|charm/.test(B0.cc.kind);
    if (rest!==restWas || n!==nextWas) {
      restWas=rest; nextWas=n;
      at.querySelector('svg').outerHTML=Slots.svg(v.next || 'swing');
      at.querySelector('span').textContent=rest ? 'Let it last' : v.next ? Slots.name(n) : 'Attack';
      at.classList.toggle('lit',!!v.next && (info(n).dmg>290 || !!info(n).fin));
    }
    if (ready !== readyWas) { readyWas = ready; at.classList.toggle('ready', ready); if (ready) snd('ready'); } at.classList.toggle('off', !v.next); at.style.setProperty('--cd', Math.max(0, (v.gcd - left) / v.gcdLen).toFixed(3)); let lit = 0;
    v.slots.forEach((x, i) => { if (!x) return; const b = btns[i], off = K.A[x.id] && !K.A[x.id].off && v.gcd > 0, wait = Math.max(x.cd, off ? v.gcd : 0), of = x.cd >= wait ? x.of || v.gcdLen : v.gcdLen; b.style.setProperty('--cd', Math.min(1, wait / of).toFixed(3));
      const t = x.cd > Math.max(1, v.gcd + .06) && x.of > 1 ? x.cd > 99 ? Math.ceil(x.cd / 60) + 'm' : Math.ceil(x.cd) + '' : '', on = !!x.lit && !v.away && x.can && lit++ < 3; if (b.children[1].textContent !== t) b.children[1].textContent = t; b.classList.toggle('off', !x.can && x.why !== 'cd' && !!x.why); b.classList.toggle('hint', tip ? b.classList.contains('hint') : on); });
    for (const [id, a] of [['aurasA', v.auras], ['aurasB', hidden() ? [] : B0.auras]]) { const top = a.filter(x => !/^(betterhamstring|stagform)$/.test(x.id)).sort((p, r) => (K.HARD.includes(r.kind) - K.HARD.includes(p.kind)) || (id === 'aurasA' ? r.bad - p.bad : 0) || p.left - r.left).slice(0, id === 'aurasA' ? 4 : 8), box = $(id), key = top.map(x => x.id).join(); if (box.dataset.k !== key) { box.dataset.k = key; box.innerHTML = top.map(x => `<i class="${x.bad ? 'bad' : ''}" style="--tint:${Slots.tint(x.id)}" title="${esc(Slots.name(x.id))}">${Slots.svg(x.id, x.kind)}<b></b></i>`).join(''); } top.forEach((x, i) => { box.children[i].lastChild.textContent = x.left < 30 ? Math.ceil(x.left) : ''; }); }
    { const c = v.cc, b = $('cc'); b.className = c ? 'on' : ''; if (c) { if (c.kind !== ccWas.kind || c.left > ccWas.left + .05) ccOf = Math.max(c.left, .1); b.firstChild.textContent = Slots.KIND[c.kind] || Slots.name(c.id); b.lastChild.style.transform = `scaleX(${Math.min(1, c.left / ccOf)})`; } ccWas = c || {}; }
    $('run').classList.toggle('show', (!!spec.party || show.a < (pack ? .55 : .4)) && !fled);
    const resource = (v.resName || 'Mana') + ' ' + Math.floor(v.res);
    if ($('resource').textContent !== resource) $('resource').textContent = resource;
    const pool = (v.resName || 'Mana').toLowerCase(); if (mine.dataset.res !== pool) { mine.dataset.res = pool; mine.querySelector('.rage .fill').style.background = `linear-gradient(${POOL[pool] || POOL.mana})`; } mine.querySelector('.rage .fill').style.transform = `scaleX(${Math.min(1, v.res / 100)})`;
    const combo = spec.me.cls === 'rogue' || v.form === 'cat' || spec.me.cls === 'druid' && v.form === 'stealth'; if (cps.children.length !== (combo ? 5 : 0)) cps.innerHTML = combo ? '<i></i>'.repeat(5) : ''; if (combo) for (let i = 0; i < 5; i++) cps.children[i].className = i < v.cp ? 'on' : ''; if (v.cp > cpWas && v.cp === 5) snd('flow', 5); cpWas = v.cp;
    { const c = v.cast || v.windup, b = $('own'); b.className = c ? 'on' : ''; if (c) { b.firstChild.textContent = Slots.name(c.ab); const u = Math.min(1, Math.max(0, (c.left - left) / c.of)); b.lastChild.style.transform = `scaleX(${c.chan ? u : 1 - u})`; } }
    castHud(left);
    if (!ally && !know.atk && !tip && ready && M.t > 1) teach('atk', pack ? 'Tap your foe or hold Attack' : 'Tap or hold Attack', 'Tap once for one move. Hold to repeat your rotation.', 'attack');
    if (!ally && v.away && !tip && M.t > 3.2) { if (!$('call').className) call('Fighting by your plan', 'Tap Attack to take over', true); } else if ($('call').textContent.startsWith('Fighting by')) uncall();
  };
  let ofF = M.F; // when a server corrects the fight, everybody glides to the right place instead of jumping
  const take = (o, v, fix) => { if (v.x !== undefined) { if (fix) { o.sx = (o.sx || 0) + o.x - v.x; o.sz = (o.sz || 0) + o.z - v.z; o.px = v.x; o.pz = v.z; } o.x = v.x; o.z = v.z; o.yaw = v.yaw; } };
  // Without a finger on the stick your feet do the obvious thing: keep up with them, or stay in casting range. Only while you are playing.
  // The live socket and fixed simulation ticks must agree on which way
  // the thumb moved. The combat engine expects target-relative input.
  function steerStick(){
    const running=mouse?.buttons===3;
    const manual=M.live && (stick.id!==null || held.size>0 || running);
    if(!ally&&!field&&!deck&&!freeCamera&&!running)return M.move(-stick.x,-stick.y,manual);
    const v=active();
    const heading=(mouse?.buttons===1?mouse.heading:view)-(deck?.yaw||0);
    const yaw=(B0.x===undefined?v.yaw:Math.atan2(B0.x-v.x,B0.z-v.z))-heading;
    if(running)return M.move(Math.sin(yaw),-Math.cos(yaw),manual);
    return M.move(stick.x*Math.cos(yaw)-stick.y*Math.sin(yaw),
      stick.y*Math.cos(yaw)+stick.x*Math.sin(yaw),manual);
  }
  const feet = () => {
    if (!controls()) return;
    if (hands && mouse?.buttons!==3 && stick.id === null && !held.size && clock - stick.up > .8) hands = false;
    if (hands) return steerStick();
    const v = active(), far = v === A0 ? rangedHero : true, d = B0.stealth || B0.x === undefined ? 0 : Math.hypot(v.x - B0.x, v.z - B0.z); M.move(0, v.away || v.busy || fled || clock - pressed > 3 || (pack && recs.some(r => !r.dead && crushing(r.V))) || (B0.cc && /turnsheep|incap|blind|sleep/.test(B0.cc.kind) && far) ? 0 : d > (far ? 26 : 2.4) ? 1 : 0); };
  const rules = dt => {
    if (M.live) feet(); // also flush the latest stick sample between pictures
    acc += dt * (M.rate || 1); while (acc >= M.dt && !M.over) { if (!M.live) feet(); if (!M.next()) { acc = M.dt; break; } acc -= M.dt; for (const o of [pm, ...(ally ? [ally.p] : []), ...recs.map(r => r.p)]) { o.px = o.x; o.pz = o.z; o.py = o.yaw; } A0 = M.view('a'); if (ally) { ally.V = M.view('p'); if (pilot !== M.F.selected || M.F !== ofF) syncPilot(); } syncPet(wearA, A0); if (pack) muster(); B0 = M.view('b'); if (!pack) syncPet(wearB, B0); const fix = pack && M.F !== ofF; ofF = M.F; take(pm, A0, fix); if (ally) take(ally.p, ally.V, fix); if (pack) { for (const r of recs) if (!r.dead) take(r.p, r.V, fix); } else take(pf, B0);
      contacts.clear();
      for (const e of M.log()) { if (e.k === 'flee' && (e.who === 'a' || ally && e.who === 'p')) { releaseAttack(); fled = true; } if (e.who === 'a' && (e.k === 'hit') && info(e.ab).range && info(e.ab).range[1] > 9) lastShot = e.ab; event(e); } }
    if (M.over) { releaseAttack(); over = true; return finish(); } repeatAttack(); follow(Math.min(1, acc / M.dt), dt); follows(); };
  let lastShot = null;

  // ---------- every frame ----------
  const sh = V(), off = V(), look = V(), UP = V(0, 1, 0);
  const frame = real => {
    if(resizePending){resizePending=false;size();}
    const waiting=!me.demo?me:ally && !ally.f.demo?ally.f:
      recs.find(r=>r.f instanceof Fighter && !r.f.demo)?.f;
    S.modelStatus(waiting);
    real = Math.min(real, .05); clock += real; let dt; slow += (slowTo - slow) * Math.min(1, real * 9); if (stop > 0) { stop -= real; dt = real * .02; } else dt = real * slow; if (M.live && mode === 'fight' && !over) { dt = real; slow = 1; } if (ended === 2) endAt += real;
    for (let i = 0; i < q.length; i++) if ((q[i].t -= dt) <= 0) { const f = q.splice(i--, 1)[0].f; f(); if (dead) return; }
    if (tip && clock - tipAt > (tip === 'atk' ? (know.atk ? 4 : 8) : 3.2)) drop(); // the moment has passed
    if(deck&&live())deck=S.deckBattle(G.ui.c,vessel);
    if (live()) { rules(dt); if (live()) hud(real); }
    for (const [button, p] of pending) if (M.ack >= p.n || clock >= p.until || !live()) {
      delete button.dataset.pending;
      pending.delete(button);
    }
    if (walking) { mp.z -= 1.17 * dt; const s = Math.floor((me.walk + 1.2) / Math.PI); if (s !== step) { step = s; snd('step'); kickup(V(0, 0, mp.z - .2), 4, .6); } }
    else if (mode === 'fight' && !wearA.now && Math.floor(me.walk / Math.PI) !== step) { step = Math.floor(me.walk / Math.PI); if (me.v.lengthSq() > 1) { snd('step'); kickup(mp, 5, .8); } }
    if (glide) { glide.t += dt / .5; const u = Math.min(1, glide.t); mp.lerpVectors(glide.from, glide.to, u * u * (3 - 2 * u)); if (u >= 1) glide = null; }
    if (hidden() && M.t > 3 && live()) { hidT -= dt; if (hidT <= 0) { hidT = .27; kickup(fp, 9, 1.1); } foe.dis += ((bolt > .15 ? .72 : 1) - foe.dis) * Math.min(1, real * 12); foe.disTo = foe.dis; }
    if (fly) { fly.t += dt; const u = Math.min(1, fly.t / fly.d); nade.position.lerpVectors(fly.a, fly.b, u); nade.position.y += Math.sin(u * Math.PI) * 1.1; FX.add(nade.position.x, nade.position.y, nade.position.z, 0, .2, 0, {l:.25, c:[1, .5, .15], s:.06, glow:1.5}); }
    // light, fighters, cloth
    me.root.position.set(mp.x, gy(mp), mp.z);
    if (ally) {
      const f = ally.f;
      f.root.position.set(ally.at.x,gy(ally.at),ally.at.z);
      f.gust = me.gust; f.update(dt,floorY);
      ally.wear.update(dt,f,ally.V,spec.ally.cls,FX,ended ? null : foe.root.position,false);
      ally.ring.visible = live() && controls();
      ally.ring.position.copy(active() === A0 ? me.root.position : f.root.position);
      ally.ring.position.y += .055;
      if(ally.ring.visible)G.terrain.groundRing(field?.at,ally.ring);
    }
    for (const r of recs) { r.f.root.position.set(r.at.x, gy(r.at), r.at.z); if (r.dead) r.dead += dt; } me.gust = foe.gust = .9 + .5 * Math.sin(clock * .7) + (walking ? 1.1 : 0); me.update(dt,floorY); for (const r of recs) r.f.update(dt,floorY); if (mode === 'fight' || ended) { const kept = pack && !ended && recs.find(r => !r.dead && growled(r.V)); if (kept) wearA.bite = Math.max(wearA.bite || 0, .3); /* the pet stands on the one it keeps busy */ wearA.update(dt, me, A0, spec.me.cls, FX, ended ? null : (kept ? kept.f : foe).root.position, A0.pet !== false && !ended); if (pack) { for (const r of recs) if (!r.dead) { r.wear.update(dt, r.f, r.V, r.V.cls || '', FX, ended ? null : me.root.position, !!r.wear.petKind && !ended); } else r.wear.clear(); tags(); } else wearB.update(dt, foe, B0.auras ? B0 : BLANK, spec.foe.cls, FX, ended ? null : me.root.position, B0.pet !== false && !hidden() && !ended); } if (eyesT) { foe.B.head.visible = true; if (foe.B.eyes) foe.B.eyes.opacity = 1; }
    if(field){
      S.groundPet(wearA,field.at);
      if(ally)S.groundPet(ally.wear,field.at);
      for(const r of recs)S.groundPet(r.wear,field.at);
    }
    for (const [i, f, k] of [[0, me, 'oL'], [1, me, 'oR'], [2, foe, 'oL'], [3, foe, 'oR']]) { W.feet[i].setFromMatrixPosition(f.B[k].matrixWorld); if (f.dis > .9) W.feet[i].y = 9; }
    const lp = me.at('pelvis', [.3, .12, .3]); W.lantern.position.set(lp.x + (walking ? .95 : -.1), 1.5 + (field||deck?me.root.position.y:0), mp.z + (walking ? -1.25 : .9)); W.lantern.intensity = (mode === 'fight' ? 2 : 2.8) * (1 - day() * .85) * (1 + .09 * Math.sin(clock * 11) + .06 * Math.sin(clock * 23.7)) * (1 - dark * .8);
    if (wet) { boltIn -= dt; if (boltIn < 0 && mode === 'fight') { boltIn = rnd(9, 20); strike(rnd(.5, 1.8)); } } bolt = Math.max(0, bolt - real * 1.9); W.bolt.value = calm ? 0 : bolt * bolt * (bolt > .82 || bolt < .66 ? 1 : .15);
    if (wagon && Math.random() < dt * 34) { const a = rnd(-1.3, 1.3), z = site.group.position.z + site.z; FX.add(site.x + a, rnd(.8, 1.9), z + rnd(-.5, .5), rnd(-.2, .7), rnd(.9, 2.4), rnd(-.3, .3), {l:rnd(.8, 2.4), c:[1, .42, .1], s:rnd(.015, .04), glow:2.2, w:2.5, dr:.5}); if (Math.random() < .3) FX.add(site.x + a, 2.4, z, rnd(.1, .6), rnd(.7, 1.2), 0, {l:3, c:[.03, .028, .028], s:rnd(.5, .9), a:.32, gr:2.4}); }
    W.burst.intensity *= Math.exp(-real * 9); const cz = walking || !M.t ? mp.z : (mp.z + fp.z) / 2 + 2, cx = (mp.x + fp.x) / 2; if(field)fieldTerrain(dt); W.update(dt, field?mp.z:cz, cam, true); W.flake(FX, field?mp.z:cz, dt,field?mp.x:0); scene.fog.density = Math.min(scene.fog.density, .034 * (cam.userData.airScale || 1)); W.moon.intensity = W.moon.intensity * (1 - dark * .55) + W.bolt.value * 5; W.moon.target.position.x = cx; W.moon.position.x = cx+18*Land.MOON.x; W.moon.target.updateMatrixWorld();
    watch(dt); spells(dt); FX.update(dt);
    // camera
    const lens=live()?zoom:1;
    if(cam.zoom!==lens){
      cam.zoom=calm||Math.abs(lens-cam.zoom)<.001?lens:cam.zoom+(lens-cam.zoom)*(1-Math.exp(-16*real));
      cam.updateProjectionMatrix();
    }
    trauma=Math.max(0,trauma-real*1.9);
    const tr=calm?0:trauma*trauma;
    if(deck){
      const orbit=freeCamera||{cameraYaw:Math.PI-deck.yaw,cameraPitch:.68};
      view=viewTo=-orbit.cameraYaw;
      const target=hidden()?null:fp;
      S.atlasCamera(cam,{x:mp.x,z:mp.z,...orbit},target,target?1:0,real);
      cam.position.y+=deck.y;
      cam.updateMatrixWorld();
      S.atlasView(G.ui.c,deck,cam,dt);
    }else if(!field&&freeCamera&&live()){
      S.atlasCamera(cam,{x:mp.x,z:mp.z,...freeCamera},null,0,real);
    }else if(!field){
    const k = 1 - Math.exp(-real * C.k); C.p.lerp(C.tp, k); C.l.lerp(C.tl, k); C.f += (C.tf - C.f) * k; if (live()) { const o = Math.abs(lerpA(view, viewTo, 1) - view); view = lerpA(view, viewTo, 1 - Math.exp(-real * (4 + Math.min(14, o * 12)))); } // swings faster the further they get round you
    const wob = calm ? 0 : 1; sh.set(Math.sin(clock * 71) + Math.sin(clock * 43), Math.sin(clock * 63 + 2) + Math.sin(clock * 37), 0).multiplyScalar(tr * .055);
    const wide = Math.max(0, cam.aspect - .75), near = 1 - Math.min(.16, wide * .16); off.set(C.p.x + sh.x + .035 * wob * Math.sin(clock * .6), C.p.y + sh.y + .025 * wob * Math.sin(clock * .83), C.p.z * near).applyAxisAngle(UP, view); cam.position.copy(off).add(mp);
    if (wagon) { const dx = cam.position.x - site.x, dz = cam.position.z - site.group.position.z - site.z, d = Math.hypot(dx, dz); if (d < 2.6) { cam.position.x += dx / (d || 1) * (2.6 - d); cam.position.z += dz / (d || 1) * (2.6 - d); } } cam.position.y = Math.max(cam.position.y, Land.hills(cam.position.x, cam.position.z) + .35);
    look.set(C.l.x + sh.x * .6, C.l.y + sh.y * .6 + Math.min(.5, wide * .5), C.l.z).applyAxisAngle(UP, view).add(mp); cam.lookAt(look); cam.rotateZ(tr * .03 * Math.sin(clock * 51)); cam.fov = C.f * (1 - Math.min(.2, wide * .22)); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    }
    // grade
    const low = live() && show.a < .3; dark += (darkTo - dark) * Math.min(1, real * 3.5); U.dark.value = dark; U.day.value = day(); U.hurt.value = Math.max(low ? .3 + .14 * Math.sin(clock * 7.6) : 0, U.hurt.value - real * 1.5); U.grey.value += ((stunFx ? .8 : 0) - U.grey.value) * Math.min(1, real * 8); flashV.multiplyScalar(Math.exp(-real * 13)); U.flash.value.copy(flashV); zoomFx *= Math.exp(-real * 7); abFx *= Math.exp(-real * 7); U.zoom.value = calm ? 0 : zoomFx; U.ab.value = calm ? 0 : abFx + tr * .008; U.t.value = clock % 60;
    for (const f of [me, ...(ally ? [ally.f] : []), ...recs.map(r => r.f)]) if (f.u && f.u.uNight) f.u.uNight.value = 1 - U.day.value; // creatures have no such light
    post.impact.update(real,cam);
    if (!api.fast) { W.sight(cam.position, mp, walking ? mp : fp); if (wet) W.reflect(R, cam); post.render(scene, cam); } if (S.sound) { Sound.tick(real, low); }
    numbers.draw(real);
  };
  if (ally) {
    root.insertAdjacentHTML('beforeend', '<div id="d-party" role="group" aria-label="Take control"><button type="button" id="d-orders">Orders<kbd>Esc</kbd></button></div><button type="button" id="d-heal"><span></span><kbd>H</kbd></button>');
    for (const id of ['a','p']) {
      const b = portraits[id] = document.createElement('button');
      b.type = 'button'; b.dataset.pilot = id;
      b.disabled = !!M.F.fixed && M.F.fixed !== id;
      b.innerHTML = '<i class="faceTile"></i><b></b><strong></strong><span><i></i></span><small></small>';
      const hero=id==='p'?spec.ally:spec.me;
      const n=Math.max(0,Object.keys(G.RACES).indexOf(hero.race))+(hero.body==='female'?10:0);
      b.firstChild.style.backgroundPosition = (n%5)*25 + '% ' + Math.floor(n/5)*100/3 + '%';
      b.children[1].textContent = id === 'p' ? ally.name : spec.me.name;
      b.title = G.CLASSES[hero.cls].n + (b.disabled ? ' · Orders only' : ' · E');
      b.setAttribute('aria-label', b.children[1].textContent + ', ' + b.title);
      b.onclick = () => selectPilot(id);
      $('party').insertBefore(b,$('orders'));
    }
    $('orders').onclick = () => selectPilot(null);
    $('orders').title = 'Both heroes follow orders. Choose a portrait to resume.';
    $('heal').onclick = cycleHeal;
    $('heal').title = 'Choose a target for healing and wards';
    syncPilot(); partyHud();
  }
  const api = G.fights.now = {get F() { return M.F; }, M, recs, frame, use, el, wearA, wearB, ally, select:selectPilot, get active() { return active(); }, get a() { return A0; }, get b() { return B0; }, stick, spec, get mode() { return mode; }, get ended() { return ended; }, get cue() { return cue; }, get view() { return view; }, set hands(v) { hands = v; }, me, foe, mp, fp, cam, R, W, close}; // for tests
  if(!field&&!deck){ const l = level; level = 0; size(); const hid = [nade, me.trR.mesh, me.trL.mesh, foe.trR.mesh, foe.trL.mesh], d = [me.dis, foe.dis]; hid.push(shade); hid.forEach(o => { o.visible = true; }); foe.dis = .5; foe.update(0); for (const b of ready) { b.root.visible = true; b.root.position.copy(fp); } U.zoom.value = .1; wearA.warm(true); wearB.warm(true); if (wet) W.reflect(R, cam); post.render(scene, cam); hid.forEach(o => { o.visible = false; }); U.zoom.value = 0; wearA.warm(false); wearB.warm(false); [me.dis, foe.dis] = d; for (const b of ready) Beast.give(b); level = l; size(); } // draw everything once, so nothing has to be prepared mid-fight
  else frame(0);
  let then = 0, soft = 1 / 60, rest = 0; const ts = [], pace = Pace(LEVELS, level, l => { level = l; resizePending=true; rest = 15; });
  const loop = t => { if (dead) return; requestAnimationFrame(loop); if (G.fights.step) return; const d = (t - then) / 1000; then = t; if (d > .5 && !M.live || d <= 0) return; soft += (Math.min(d, .05) - soft) * .2; frame(Math.abs(d - soft) < .006 ? soft : d); // steady steps hide small timing wobble
    if (rest > 0) { rest--; return; } ts.push(d * 1000); if (ts.length === 40) { ts.sort((a, b) => a - b); pace.judge(ts[20], mode !== 'fight'); ts.length = 0; } };
  if (G.ui?.c && G.ui.fighting) {
    G.ui.desktop?.battle(true);
    offs.push(()=>G.ui.desktop?.battle(false));
  }
  requestAnimationFrame(loop);
});
const bare = spec => ({...spec, foe:{name:spec.mobs[0].n, lvl:spec.mobs[0].level, cls:'', race:'', maxHp:1}});
// For a fight the server also runs: hunt(HuntLink object, spec) gives {done, swap(start, send)}. After swap the server's pictures go to the {picture, end, close} it returns.
const hunt = (H, spec) => { let M; const done = open(bare(spec), () => M = chase(H, spec)); return {done, close:() => { const n = G.fights.now; if (n && n.M === M) n.close(); }, swap(o, send) { const R = globalThis.FightPlayback(o, send); M.swap(R.M); return {picture:R.picture, end:m => { R.end(m); return done; }, close:R.close}; }}; };
{ const plain = G.fights.live; G.fights.use({open, hunt, pack:spec => open(bare(spec), () => chase(here(spec), spec)), live:(o, send) => S.manual ? plain(o, send) : live(o, send)}); }
}
}
