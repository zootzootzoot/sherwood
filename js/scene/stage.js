// The living picture behind every screen: your character out on the road, at work, by a fire, or home at an inn.
// It only looks at a character and never changes one. G.stage.look(c) is called with whoever is being played, many times a second.
{
const G = globalThis.WI, S = G.stage = {on:false, paused:false, look() {}, pause() {}, resize() {}, numbers:null, cover:{x:0, y:0}};
const canvas = document.getElementById('view');
const T = globalThis.THREE; let R = null;
if (T && globalThis.Land && globalThis.Fighter && globalThis.Creature && canvas) try { R = new T.WebGLRenderer({canvas, antialias:false, powerPreference:'high-performance'}); if (!R.capabilities.isWebGL2) R = null; } catch (x) { R = null; }
if (!R) document.documentElement.classList.add('flat'); else {
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a);
R.shadowMap.enabled = true; R.shadowMap.type = T.BasicShadowMap; R.outputColorSpace = T.LinearSRGBColorSpace;
{ // eight spread samples: soft shadow edges for a fraction of the usual cost
  const k = 'shadowmap_pars_fragment', c = 'shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );', o = [[-.33, -.94], [.94, -.34], [.34, .94], [-.94, .33], [-.4, -.2], [.2, -.45], [.45, .25], [-.2, .45]];
  T.ShaderChunk[k] = T.ShaderChunk[k].replace(c, `vec2 px = vec2( 2.2 ) / shadowMapSize; shadow = ( ${o.map(([x, y]) => `texture2DCompare( shadowMap, shadowCoord.xy + px * vec2( ${x}, ${y} ), shadowCoord.z )`).join(' + ')} ) * .125;`)
    .replace('return shadow;', 'vec2 rim = min( shadowCoord.xy, 1. - shadowCoord.xy ); return mix( 1., shadow, smoothstep( 0., .12, min( rim.x, rim.y ) ) );'); } // shadows fade out where the shadow map ends
const scene = new T.Scene(), cam = new T.PerspectiveCamera(50, 1, .05, 120);
{ // something for metal to reflect
  const e = new T.Scene(); e.add(new T.Mesh(new T.SphereGeometry(10, 24, 16), new T.ShaderMaterial({side:T.BackSide, uniforms:{sun:{value:Land.MOON}}, vertexShader:'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader:'uniform vec3 sun;varying vec3 d;void main(){vec3 n=normalize(d);vec3 c=mix(vec3(.05,.045,.035),vec3(.2,.27,.3),smoothstep(-.1,.3,n.y));c=mix(c,vec3(.06,.1,.15),smoothstep(.3,1.,n.y));c+=vec3(2.6,3.,3.)*pow(max(dot(n,sun),0.),26.);c+=vec3(1.5,.7,.24)*pow(max(dot(n,normalize(vec3(-.5,-.15,.6))),0.),9.);gl_FragColor=vec4(c,1.);}'}))); scene.environment = new T.PMREMGenerator(R).fromScene(e, .02).texture; }
const details=G.fieldDetails.create(scene);
const W = Land.build(scene), FX = Land.particles(scene), post = Land.finish(R), U = post.U;
scene.traverse(o => { if (o.material && o.material.isMeshStandardMaterial) o.material.envMapIntensity = .32; });

// ---------- the people in it ----------
const HEAVY = /warrior|paladin|shaman/, CAST = {mage:[.35, .75, 1.6], warlock:[.7, 1.5, .3], priest:[1.5, 1.35, .8], druid:[.6, 1.4, .5], hunter:[1.3, 1, .55]};
let me = null, meKind = '', foe = null, foeOn = '', mob = null, mobKey = '', props = null, propKey = '';
const hero = c => { const k = HEAVY.test(c.cls) ? 'hero' : 'foe', col = G.CLASSES[c.cls].col; if (k === meKind) return void me.dress(c).dye(col); if (me) { me.dispose(); } me = new Fighter(k, scene).dress(c); me.root.rotation.y = c.preview ? -.28 : Math.PI; me.dye(col); meKind = k; if (k === 'foe') me.u.uR.value.set(.34, .56, .66); };
const rival = k => { if (foe && foeOn === k) return foe; if (foe) foe.dispose(); foe = new Fighter(k, scene); foeOn = k; foe.dis = foe.disTo = 1; return foe; };

// Share the live fight models. The road only reads the active character sheet.
let attire = null;
const silhouette = {form:null, auras:[]};
function dressForRoad(c, mode) {
  const show = !c.preview && !c.fly && (mode==='fight' || mode==='dungeon' || mode==='walk' || mode==='camp');
  const sheet = show && ['warlock','hunter','druid'].includes(c.cls) ? G.cur(c) : null;
  const pet = sheet?.petKind || null;
  silhouette.form = sheet?.shape || null;
  if (!attire && (pet || silhouette.form)) attire = new Wear(scene);
  if (!attire) return;
  if (attire.petKind !== pet) { attire.bite = 0; attire.pet(pet); }
  if (!show) attire.clear();
}
// Wear places a pet at the owner's elevation. The two can stand on
// opposite sides of a ridge while the pet chases a target.
S.groundPet=(wear,at)=>{
  const pet=wear.petKind&&wear.pets[wear.petKind];
  if(!pet||!pet.root.visible)return;
  const p=pet.root.position;
  p.y=G.terrain.local(at,p.x,p.z);
};
function drawClass(dt) {
  if (!attire || !(attire.petKind || silhouette.form || attire.now)) return;
  const target = now==='fight' || now==='dungeon' ? mob?.root.position : null;
  if (!target) attire.bite=0;
  attire.update(dt,me,silhouette,cur.cls,FX,target,true);
  if(inField)S.groundPet(attire,fieldSite);
  if (attire.now) {
    attire.now.walk = moving ? 1 : 0;
    me.trR.mesh.visible = me.trL.mesh.visible = false;
  }
}
function petHit(v) {
  attire?.snap();
  mob.act('hurt');
  num(G.ui.n(v),mob.at().add(V(-.2,.2,0)),'hit');
}

// ---------- camera ----------
const C = {p:V(.5, 1.9, 4.6), l:V(.1, 1, -3), f:50, tp:V(), tl:V(), tf:50, k:1.6}; let shotName = '';
const SHOT = { fitting:[[.7,1.39,3.5],[0,.99,0],40], walk:[[-.12, 2.08, 4.9], [0, 1.61, -4], 53], fight:[[3.3, 1.48, 1.82], [.32, 1.04, -1.12], 48], work:[[1.5, 1.75, 3.0], [.4, .7, -1.8], 48], camp:[[-1.35, 1.6, 3.0], [-.5, .72, -1.9], 48], inn:[[2.3, 2.0, 5.6], [-.7, 1.75, -4.5], 48], hunted:[[-.4, 1.55, 3.4], [.1, 1.25, -5], 56], dungeon:[[3.6, 1.85, 2.4], [.3, 1.02, -1.35], 51], sit:[[.95, 1.45, 2.4], [0, 1.0, -.6], 40] };
const shot = (n, cut) => { if (shotName === n && !cut) return; shotName = n; const [p, l, f] = SHOT[n]; C.tp.set(...p); C.tl.set(...l); C.tf = f; if (cut) { C.p.copy(C.tp); C.l.copy(C.tl); C.f = f; } };

// ---------- quality: as sharp as stays smooth ----------
const LEVELS = [1, 1.3, 1.6, 2, 2.5]; let level = 2, w = 1, h = 1;
// Resizing clears WebGL. Apply changes only when we can draw the replacement.
let resizePending=false;
const requestSize=S.resize=()=>{resizePending=true;};
const pace = Pace(LEVELS, level, l => { level = l; requestSize(); });
const size = () => { w = canvas.clientWidth || innerWidth; h = canvas.clientHeight || innerHeight; const pr = SceneScale(w,h,devicePixelRatio,LEVELS[level],S.resolution); R.setPixelRatio(pr); R.setSize(w, h, false); post.size(Math.round(w * pr), Math.round(h * pr)); FX.m.uniforms.h.value = h * pr * .9; frame(); };
const frame = () => { const {x, y} = S.cover; cam.aspect = w / h; cam.setViewOffset(w, h, w * x / 2, h * y / 2, w, h); }; // slides the picture out from under the panel
S.framing = (x, y) => { if (Math.abs(x - S.cover.x) + Math.abs(y - S.cover.y) < .004) return; S.cover = {x, y}; frame(); };

// ---------- small effects ----------
const spark = (p, n, c, sp = 4) => { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), e = rnd(-.3, 1), v = sp * rnd(.3, 1); FX.add(p.x, p.y, p.z, Math.cos(a) * v, e * v, Math.sin(a) * v * .6 + .6, {l:rnd(.18, .5), c, s:rnd(.016, .036), g:9, dr:1.5, glow:3}); } FX.add(p.x, p.y, p.z, 0, 0, 0, {l:.13, c, s:.7, glow:.7}); };
const dust = (p, n) => { const L = W.look === 'snow' ? [.5, .55, .6] : [.13, .12, .1]; for (let i = 0; i < n; i++) FX.add(p.x + rnd(-.2, .2), p.y + .06, p.z + rnd(-.2, .2), rnd(-.7, .7), rnd(.1, .45), rnd(-.4, .4), {l:rnd(.4, 1), c:L, s:rnd(.16, .36), a:.2, gr:1.4, dr:2.5}); };
let bolts = []; const bolt = (from, to, c) => bolts.push({from, to, c, t:0, d:.22});
const numbers=CombatNumbers(cam,()=>document.getElementById('nums'),()=>S.calm);
const num=numbers.show, pv=V();

// ---------- what is going on, from the character ----------
let z = 0, now = '', cur = null, last = {}, swingAt = 0, moving = false, step = 0, clock = 0, shake = 0, look = '', hourOf = -1, tense = 0, tenseTo = 0;
const placeOf = c => G.PLACE[c.trip ? c.trip.phase === 'walk' && c.trip.to != null && (c.t - c.trip.from) > (c.trip.end - c.trip.from) / 2 ? c.trip.to : c.trip.at : c.at == null ? 0 : c.at];
// A travel leg is already timed by the simulation. Sample that same path
// between updates, including its turn onto the road. The short limit keeps
// a stalled connection from showing a journey that never happened.
const automatic=c=>!c.preview&&!c.fly&&c.trip?.phase==='walk'&&G.road.watchRoad(c);
let legClock=null;
function travelTime(c,at,to,from,end){
  if(S.manual)return c.t;
  const now=performance.now()/1000;
  if(!legClock||legClock.hero!==c.id||legClock.from!==from||
      legClock.at!==at||legClock.to!==to||Math.abs(c.t-legClock.sample)>.4){
    legClock={hero:c.id,from,at,to,sample:c.t,stamp:now,time:c.t,shown:Math.min(c.t,from)};
  }else if(c.t!==legClock.sample){
    // Damp small server clock corrections without blending positions
    // across two unrelated segments or cutting a corner at a junction.
    const drift=legClock.time+now-legClock.stamp-c.t;
    legClock.time=c.t+Math.min(.04,Math.max(-.04,drift))*.65;
    legClock.stamp=now;
    legClock.sample=c.t;
  }
  // A late clock sample can slow the current leg, never reverse it.
  legClock.shown=Math.max(legClock.shown,Math.min(end,c.t+.16,legClock.time+now-legClock.stamp));
  return legClock.shown;
}
function roadPose(c){
  if(!automatic(c)){legClock=null;return null;}
  const t=c.trip;
  return G.road.walkPose(c,travelTime(c,t.at,t.to,t.from,t.end));
}
function zoneOf(c){
  if(c.fly){
    const p=G.road.travelPose(c);
    if(!p)return null;
    const o=G.road.origin(p.at);
    return G.terrain.region(p.at,o.x+p.x,o.z+p.z).key;
  }
  return automatic(c)?G.road.walkPose(c).zone:placeOf(c)?.z;
}
S.lookOf = (c,zone=zoneOf(c)) => {
  if (c.act?.t==='inst')return G.INST[c.act.n].look;
  if(c.fly&&!zone)return 'sky';
  return G.ZONE[zone]?.look||'forest';
};
// Reuse one set of minted discs. A short ballistic arc, a bounce, then a
// staggered pickup at the character's belt. No simulation state lives here.
const die = new T.CylinderGeometry(.065,.065,.016,16);
const mint = new T.MeshStandardMaterial({color:0xffb543,emissive:0x854310,metalness:.62,roughness:.3});
const coins = Array.from({length:7},(_,i)=>{
  const mesh = new T.Mesh(die,mint);
  mesh.visible = false; scene.add(mesh);
  return {mesh,i};
});
let dropAt = -10, lastDrop, origin = V(), count = 0;
// Choreograph the visual beat without delaying simulation, XP or drops.
let pending=null, freeze=0, follow=1, plantAt=.096, kick=0, swing=0;
function contact(b){
  if(b.target!==mob)return;
  const point=mob.at();
  point.z+=Math.min(.43,mob.h*.25);
  point.y+=.08;
  mob.act('hurt');
  for(const [v,x] of b.damage)num(G.ui.n(v),point.clone().add(V(0,.47,0)),x==='crit'?'crit':'hit');
  if(!S.calm){
    post.impact.start(point,b.crit,!!b.cast,false,b.angle);
    freeze=b.crit?.063:.023;
    kick=b.crit?1:.19;
    shake=Math.max(shake,b.crit?.58:.2);
    if(!b.cast)spark(point,b.crit?10:4,[1.4,.82,.17]);
  }
  if(b.final)mob.act('die');
  if(S.sound) {
    const spell=cur.cls==='hunter'?'bow1':cur.cls==='mage'?['cast','bomb','chill'][cur.spec]:
      cur.cls==='shaman'?'zap':cur.cls==='warlock'&&cur.spec===2?'bomb':'cast';
    Sound.play(b.cast?spell:b.crit?'thud':'slash');
  }
}
const castFor=c=>(c.cls==='druid' && !c.preview && G.cur(c).form || c.cls==='shaman' && c.spec===1 || c.cls==='hunter' && G.spec(c).auto!=='ranged') ? null :
  c.cls==='mage' ? [[.85,.44,1.7],[1.9,.45,.1],CAST.mage][c.spec] :
  c.cls==='warlock' && c.spec===2 ? [1.65,.48,.14] :
  c.cls==='priest' && c.spec===2 ? [1.15,.24,2.8] : CAST[c.cls];
function swingAtMob(v,x,cast){
  if(!pending && clock-swingAt>.32){
    swingAt=clock;
    attire?.act('hit');
    // Start overhead so the sword reads against the sky. The paired
    // weapon clips reverse the horizontal and overhead labels.
    const index=cast?1:swing++%3;
    const move=(me.hero?['chop','diag','slice']:['slice','diag','chop'])[index];
    const lead=cast ? .22 : me.strikeLead(move,.22);
    if(cast){
      me.play('throw',.16);
      if(v)bolt(attire?.now ? attire.now.at() : me.at('wR',[0,.1,0]),mob.at(),cast);
    }else{
      me.play(move,lead,{direct:true,after:1.28});
      if(S.sound) Sound.play('whoosh');
      plantAt=lead;
      follow=0;
    }
    if(!v&&!cast)mob.act('evade');
    if(v)pending={target:mob,wait:lead,cast,damage:[],angle:[-1.31,-.72,.18][index]};
  }
  if(!v)return num(x,mob.at().add(V(0,.34,0)),'miss');
  if(!pending){
    // Secondary damage should never restart the full swing.
    mob.act('hurt');num(G.ui.n(v),mob.at().add(V(0,.45,0)),x==='crit'?'crit':'hit');return;
  }
  pending.damage.push([v,x]);
  if(x==='crit')pending.crit=true;
}
function resetBeat(){
  pending=null;freeze=kick=0;if(me)me.plant=0;follow=1;swingAt=-1;post.impact.clear();
}

const defeat = (c,d) => {
  // A winning tick can switch directly to travel before the stage sees it.
  // Keep the last blow on screen while the reward is already available.
  if(S.modeOf(c)==='walk' && now==='fight' && c.F?.over==='win' && mob.dead<0){
    for(const [who,v] of c.F.ev || []) if(who==='pet') petHit(v);
    const blows=c.F.ev?.filter(([side,value])=>side==='m' && value)||[];
    if(blows.length && !pending)swingAt=-1;
    for(const [,value,result] of blows)swingAtMob(value,result,castFor(c));
  }
  if(pending)pending.final=true;
  else mob.act('die');
  if (S.calm) return;
  origin.copy(mob.root.position); dropAt = clock;
  count = Math.min(coins.length, 2 + Math.floor(Math.log2(1+d.gold)));
  mint.color.setHex(d.gold >= 10000 ? 0xffc655 : d.gold >= 100 ? 0xc6daff : 0xed813e);
  const tier = d.relic ? 4 : Math.max(0,...d.rows.map(r=>r.lost ? 0 : G.item(r.id)?.q || 0));
  const col = [[1,.52,.16],[1,.65,.22],[.3,1.4,.2],[.2,.65,1.8],[1.2,.28,2],[2,.6,.1]][tier];
  for(let i=0;i<(tier>=2?32:9);i++) FX.add(origin.x+rnd(-.35,.35),.22,origin.z+rnd(-.3,.3),rnd(-.12,.12),rnd(.4,tier>=2?2.3:1),0,{l:rnd(.5,1.6),c:col,s:rnd(.012,.035),glow:3,dr:.65});
};
const pickup = () => {
  if (!count) return;
  const age = clock-dropAt;
  for (const {mesh,i} of coins) {
    const t = age-.12-i*.047, a = i*2.4, u = Math.max(0,(t-.8)/.43);
    mesh.visible = t>0 && i<count && u<1 && !S.busy;
    if (!mesh.visible) continue;
    const r = Math.min(.66,t)*(.6+i*.08), b = t-.6;
    mesh.position.copy(origin);
    mesh.position.x += Math.cos(a)*r;
    mesh.position.z += Math.sin(a)*r;
    mesh.position.y += .09 + (b<0 ? .3+2.5*t-5*t*t : Math.max(0,1.1*b-5.5*b*b));
    mesh.position.lerp(me.at('pelvis',[.2,0,.15]),u*u);
    mesh.position.y += Math.sin(Math.PI*u)*.65;
    mesh.rotation.set(t*9+a,a,t*6);
    mesh.scale.setScalar(1-u*u);
  }
  if (age>1.7) count=0;
};
S.modeOf = c => { const t = c.trip, p = c.ph || {}; if (c.act && c.act.t === 'inst') return p.k === 'fight' && c.E ? 'dungeon' : 'walk'; if (c.fly) return 'walk'; if (!t) return !c.preview&&G.ui.sheet?.[0]==='welcome'&&c.camp?.until>c.t?'camp':'inn'; if (t.phase === 'walk') return 'walk'; if (t.phase === 'camp') return G.isInn(G.PLACE[t.at]) ? 'inn' : 'camp'; if (t.phase === 'fight') return 'rival'; if (c.F && p.k === 'fight') return 'fight'; if (p.k === 'scout') return 'walk'; if (p.k === 'gather') return 'gather'; if (p.k === 'rest' || p.k === 'ghost') return 'rest'; return t.find || (c.grave && c.grave.at === t.at) ? 'rest' : 'walk'; };
let resite = false; const cut = () => { z -= 40; mobKey = ""; if (attire) attire.petAt=null; resite = true; if (me) { me.cape.first = true; } U.dark.value = 1; };
// Release the previous actor before opening a new draft. Its late model
// callback cannot attach to the new rig. Keep decoded assets reusable.
S.beginCreation=()=>{
  if(S.busy)return;
  leaveField();
  S.modelStatus(null);
  if(me){me.dispose();me=null;meKind='';}
  last={};cur=null;look='';resite=true;shotName='';
  // The fitting camera always faces the same unobstructed inn clearing.
  z=-40;
  resetBeat();numbers.reset();attire?.clear();
  U.dark.value=0;
  frame();
};
S.look = c => {
  if (S.busy) return;
  if (cur && (cur.id!==c.id || !!cur.preview!==!!c.preview)){resetBeat();numbers.reset();mobKey="";attire?.clear();}
  if (cur?.preview && !c.preview && me) { me.root.rotation.y=Math.PI; me.cape.first=true; last.id=''; }
  const zone=c.act?.t==='inst' ? null : zoneOf(c);
  cur = c; hero(c); const mode = S.modeOf(c), t = c.trip, lk = S.lookOf(c,zone), hr = new Date().getHours() + new Date().getMinutes() / 60;
  const where = c.id + lk + !!c.preview + zone; if (where !== look || Math.abs(hr - hourOf) > .2) { const continuous=last.id===c.id && !c.preview && (inField && (t?.roam||automatic(c)) || flying && c.fly); const jump = look && where !== look && !continuous; if (jump) cut(); W.setLook(lk, c.preview ? 18.9 : S.hour == null ? hr : S.hour, !look || jump, zone); look = where; hourOf = hr; }
  const site = mode === 'inn' ? 'inn' : mode === 'camp' ? 'camp' : t && t.find && mode !== 'walk' ? 'find' : c.grave && t && c.grave.at === t.at && mode !== 'walk' ? 'grave' : null;
  if (resite || site !== W.site.kind) { if (!resite && (site === 'inn' || (now === 'inn' && !site))) cut(); resite = false; W.settle(z, site); if (site === 'inn' || !last.id) shotName = ''; }
  const drop = c.drops?.log.at(-1);
  if (lastDrop !== drop?.t) {
    lastDrop = drop?.t;
    if (!c.preview && drop && mob && last.id === c.id && c.t-drop.t < 3 && (now === 'fight' || now === 'dungeon')) defeat(c,drop);
  }
  dressForRoad(c,mode);
  const cast = castFor(c);
  if (mode === 'fight' || mode === 'dungeon') {
    const E = mode === 'dungeon' ? c.E : c.F, n = mode === 'dungeon' ? E.n : c.F.m.n, key = n + (mode === 'dungeon' ? (c.run ? c.run.b + ':' + c.run.p : '') : c.F.now0);
    if (key !== mobKey) { resetBeat(); if (mob) mob.free(); const L = G.monsterLook(E.m?.model||n, mode === 'dungeon' ? '' : c.F.m.type); mob = new Creature(L.kind, L.colour, scene, {cloth:L.cloth, size:mode === 'dungeon' && E.boss ? 1.45 : E.m?.trait ? 1.32 : 1}); mobKey = key; mob.root.position.set(mode === 'dungeon' ? .7 : .62, 0, z - (cast && mode === 'fight' ? 3.04 : 2.04) - (mob.h > 2 ? .4 : 0)); mob.root.rotation.y = -.16; last.over = 0; }
    if (mode === 'fight') { const F = c.F, ev = F.ev ? F.ev.splice(0) : []; if (ev.length > 8) ev.splice(0, ev.length - 8);
      for (const [who, v, x] of ev) { if (who === 'm') swingAtMob(v,x,cast);
        else if (who === 'pet') petHit(v);
        else if (who === 'p') { if(v) attire?.act('hurt'); mob.act('hit'); if (v) { num('-' + G.ui.n(v), me.at('chest', [0, .4, .1]), 'took'); me.push(rnd(-.8, .8), 1.4); if (S.sound) Sound.play('flesh'); } else num(x, me.at('chest', [0, .4, .1]), 'miss'); } else if (who === 'j') { if (S.sound) Sound.play('dread'); } else if (who === 'w') { mob.act('hit'); if (S.sound) Sound.play('warnBlock'); } else num('+' + G.ui.n(v), me.at('chest', [0, .5, .1]), 'heal'); }
      if (F.over === 'win' && !last.over) { last.over = 1; if(pending){contact(pending);pending=null;} mob.act('die'); } }
    else { const s = Math.floor(E.t || 0); if (s !== last.s) { last.s = s; if (E.dps) swingAtMob(E.dps*rnd(.8,1.3),Math.random()<.2?'crit':'hit',cast); if (s % 3 === 0) mob.act('hit'); if (E.hp <= 0 || E.over) mob.act('die'); } }
  } else if (mob) { if(pending && !pending.final)resetBeat(); if (mob.dead < 0 && !pending) mob.disTo = 1; if (mob.dis > .96 || mob.gone) { mob.free(); mob = null; mobKey = ''; } }
  if (mode === 'rival' && t.hunted) { const f = rival(HEAVY.test(t.hunted.foe.cls) ? 'hero' : 'foe'); f.dress(t.hunted.foe).dye(G.CLASSES[t.hunted.foe.cls].col, t.hunted.foe.cls === c.cls); if (f.disTo === 1) { f.disTo = 0; f.root.position.set(.55, 0, z - 2.5); f.root.rotation.y = -.12; if (S.sound) Sound.play('ambush'); } } else if (foe) foe.disTo = 1;
  if (mode === 'gather' && c.ph && clock - swingAt > 1.6) { swingAt = clock; me.play(meKind === 'hero' ? 'chop' : 'diag', .3); if (S.sound) Sound.play(({Mining:'mine',Herbalism:'herbs',Fishing:'splash'})[c.duty?.goal] || 'wood'); setTimeout(() => props && spark(props.position.clone().add(V(0, .5, .3)), 6, [1.4, .9, .4], 2.5), 300); }
  if (c.got) { for (const [id, q] of c.got.slice(0, 2)) num(`+${q} ${G.t(id)}`, me.at('chest', [0, .7, .1]), 'xp'); c.got = null; }
  const pk = mode === 'gather' ? (c.duty && c.duty.goal) || 'Mining' : ''; if (pk !== propKey) { propKey = pk; if (props) { scene.remove(props); props = null; } if (pk) { props = node(pk); props.position.set(.3, 0, z - 1.35); scene.add(props); } }
  if (c.ding && c.ding !== last.ding) { if (last.ding !== undefined && c.t - c.ding < 5) { for (let i = 0; i < 60; i++) FX.add(rnd(-.6, .6), rnd(0, .3), z + rnd(-.5, .5), 0, rnd(1, 4), 0, {l:rnd(.6, 1.6), c:[1.6, 1.1, .3], s:rnd(.02, .05), glow:3, dr:1}); num(`Level ${c.lvl}`, me.at('head', [0, .4, 0]), 'ding'); if (S.sound) Sound.play('win'); } last.ding = c.ding; } if (last.ding === undefined) last.ding = c.ding || 0;
  tenseTo = t && t.hunted ? 1 : 0; moving = mode === 'walk' && !pending && !(mob && mob.dead >= 0 && !mob.gone); others(c, mode); cued(c);
  shot(c.preview ? 'fitting' : mode === 'walk' ? (tenseTo ? 'hunted' : 'walk') : mode === 'rival' ? 'fight' : mode === 'gather' ? 'work' : mode === 'rest' ? (site ? 'work' : 'sit') : mode, !last.id); last.id = c.id; now = mode;
};
// ---------- the others: whoever stands down the road, and whoever joins a quick fight ----------
// They are the same bodies the full fight uses (Beast), so meeting them here also gets them ready for it.
let crowd = [], crowdKey = '', stand = 0; const WAIT = [[1.4, 0], [-1.35, .5], [2.2, 1.6], [-2.2, 2.1], [.05, 2.7]], JOIN = [[-.62, -2.35], [1.75, -2.7], [-1.35, -3.1], [2.35, -3.5]];
function takeCreature(m){
  const look=G.monsterLook(m.model||m.n,m.type);
  return Beast.take({...look,size:(look.size||1)*(m.trait?1.32:m.elite?1.15:1)},scene);
}
const drop1 = o => { if (o.b.c.dead < 0) o.b.disTo = 1; o.out = 1; }, others = (c, mode) => {
  if (!globalThis.Beast) return;
  const t=c.trip;
  if(automatic(c) || t?.roam || t?.enterField && t.fieldPos && t.phase==='work'){
    for(const o of crowd)Beast.give(o.b);
    crowd=[]; crowdKey='';
    return;
  }
  const pack = t?.ahead, ahead = pack?.m?.length && (mode === 'walk' || mode === 'rest') ? pack.m : null, adds = mode === 'fight' && c.F && c.F.adds || null, list = (ahead || adds || []).slice(0, 5), kind = ahead ? 'ahead' : adds ? 'adds' : '', key = c.id + kind + (ahead ? ahead[0].n + (pack.at || '') : mobKey);
  if (key !== crowdKey) { crowdKey = key; crowd.forEach(drop1); stand = z - 9.5; } if (ahead && (z - stand > 16 || z < stand)) stand = z - 9.5; // the scene has moved on
  list.forEach((x, i) => { const m = x.m && x.m.n ? x.m : x, id = kind + i + m.n; let o = crowd.find(o => !o.out && o.i === i); if (o && o.id !== id) { drop1(o); o = null; }
    if (!o) { const b=takeCreature(m); o = {id, i, b, kind, at:rnd(.6, 1.8), turn:rnd(-1.2, 1.2)}; b.dis = 1; b.disTo = 0; crowd.push(o); if (kind === 'ahead' && i && S.sound) Sound.play('step2'); }
    const [px, pz] = (kind === 'ahead' ? WAIT : JOIN)[i] || [0, 3]; o.b.root.position.set(px * (kind === 'ahead' ? 1.15 : 1), 0, kind === 'ahead' ? stand - pz : z + pz); if (x.hp <= 0 && o.b.c.dead < 0) o.b.play('die'); });
  for (const o of crowd) if (!o.out && o.i >= list.length) { if (kind === 'adds') o.b.play('die'); drop1(o); }
  if (ahead && z - stand < 5.6) moving = false; // stop at a safe distance and look them over
}, mill = dt => { for (let i = crowd.length; i--;) { const o = crowd[i]; if (o.kind === 'adds' && !o.out && o.b.c.dead < 0 && (o.at -= dt) < 0) { o.at = rnd(1.6, 2.4); o.b.play('hit'); } o.b.root.rotation.y = o.kind === 'adds' ? -.3 * Math.sign(o.b.root.position.x) : o.turn + .5 * Math.sin(clock * .35 + o.i * 2); o.b.update(dt); if (o.out && (o.b.dis > .96 || o.b.gone)) { Beast.give(o.b); crowd.splice(i, 1); if (!crowd.length) Beast.trim(); } } };
// Something moved. The same sound and shape as in a fight, whoever it turns out to be. Tapping it calls G.ui.acts.face(side).
S.CUE = '<i></i><svg viewBox="0 0 60 120"><path d="M30 14c9 0 13 8 13 17 0 6 9 9 12 22 3 14 2 40 1 67H4C3 93 2 67 5 53c3-13 12-16 12-22 0-9 4-17 13-17Z"/><g><circle cx="25" cy="31" r="1.900"/><circle cx="35" cy="31" r="1.900"/></g></svg>';
let cueOf = 0, cueEl = null; const cued = c => { const q = c.preview ? null : G.road.cue(c), on = q ? q.end : 0; if (on === cueOf) return; cueOf = on; if (cueEl) { const b = cueEl; cueEl = null; b.disabled = true; b.removeAttribute('id'); b.classList.remove('on'); setTimeout(() => b.remove(), 300); } if (!on) return;
  const b = cueEl = document.createElement('button'), side = q.side < 0 ? -1 : 1; b.type = 'button'; b.id = 'roadcue'; b.className = 'cue ' + (side < 0 ? 'left' : 'right'); b.setAttribute('aria-label', 'Something moved. Turn to face it'); b.innerHTML = S.CUE; document.body.append(b); void b.offsetWidth; b.classList.add('on'); if (S.sound) Sound.play('rustle', side); if (navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate(18);
  b.addEventListener('click', () => { if (b !== cueEl || b.disabled) return; b.disabled = true; b.classList.remove('on'); if (S.sound) Sound.play('whoosh', .7); const f = G.ui.acts && G.ui.acts.face; if (f) f(side); }); };

const node = k => { const g = new T.Group(), st = new T.MeshStandardMaterial({color:k === 'Mining' ? 0x3d4442 : 0x2c4426, roughness:.85, flatShading:k === 'Mining'}); st.envMapIntensity = .4;
  if (k === 'Mining') { for (const [x, y, s] of [[0, .3, .55], [.42, .2, .36], [-.36, .16, .32]]) { const m = new T.Mesh(new T.IcosahedronGeometry(s, 1), st); m.position.set(x, y, 0); m.rotation.set(x, y * 3, 1); m.castShadow = m.receiveShadow = true; g.add(m); } const o = new T.MeshStandardMaterial({color:0xc87a3a, metalness:.9, roughness:.35, emissive:0x3a1604}); for (let i = 0; i < 9; i++) { const a = i * 2.1, m = new T.Mesh(new T.OctahedronGeometry(rnd(.05, .1)), o); m.position.set(Math.cos(a) * .4, .22 + (i % 4) * .13, .3 + Math.sin(a) * .13); g.add(m); } }
  else if (k === 'Herbalism') { const gl = new T.MeshStandardMaterial({color:0xe6b24a, emissive:0x9a5a10, roughness:.6}); for (let i = 0; i < 9; i++) { const a = i * .7, l = new T.Mesh(new T.ConeGeometry(.05, .6, 5).translate(0, .3, 0), st); l.rotation.set(Math.cos(a) * .7, 0, Math.sin(a) * .7); l.castShadow = true; g.add(l); if (i % 2) { const f = new T.Mesh(new T.IcosahedronGeometry(.07, 0), gl); f.position.set(-Math.sin(a) * .35, .52, Math.cos(a) * .35); g.add(f); } } }
  else { const m = new T.Mesh(new T.CircleGeometry(1.5, 40).rotateX(-1.571), new T.MeshStandardMaterial({color:0x0a2a33, roughness:.08, metalness:.4})); m.position.set(0, .06, -.5); m.scale.set(1.3, 1, .8); g.add(m); const b = new T.Mesh(new T.SphereGeometry(.05, 10, 8), new T.MeshStandardMaterial({color:0xd8402c, emissive:0x701008})); b.position.set(.1, .1, -.4); g.add(b); }
  return g; };

// Models load independently of the simulation. One unobtrusive status
// follows the exposed canvas and never consumes combat or drag input.
const notice=document.createElement('div');
notice.id='model-status';
notice.hidden=true;
notice.innerHTML='<span role="status"></span><button type="button">Retry</button>';
document.body.append(notice);
const retry=notice.lastElementChild;
let waiting=null;
retry.onclick=()=>{
  if(waiting?.loadFailed)waiting.retryModel?.();
  else if(waiting===me && cur?.preview)DemoBodies.restart(DemoBodies.id(cur));
};
S.modelStatus=f=>{
  if(!f){
    if(waiting){notice.hidden=true;waiting=null;}
    return;
  }
  const x=S.busy?0:S.cover.x, y=S.busy?0:S.cover.y;
  const failed=!!f.loadFailed;
  const stalled=!failed && f===me && cur?.preview && DemoBodies.slow(DemoBodies.id(cur));
  const key=[x,y,failed,stalled,S.busy].join('|');
  waiting=f;
  if(!notice.hidden && notice.dataset.state===key)return;
  notice.dataset.state=key;
  notice.style.left=(1-x)*50+'%';
  notice.style.top=(S.busy?22:50*(1-y))+'%';
  notice.firstChild.textContent=failed?'Character unavailable':'Loading character…';
  retry.hidden=!failed&&!stalled;
  notice.hidden=false;
};
// ---------- the frame ----------
// Keep the Road target on the visible creature as the camera approaches.
const markPoint = V();
const placeMark = () => {
  const mark = document.getElementById('roadMark');
  if (!mark) return;
  const mob = crowd.find(o => !o.out && o.kind==='ahead' && o.i===0)?.b;
  if (!mob || mob.dis>.75) { mark.hidden=true; return; }
  markPoint.copy(mob.root.position);
  markPoint.y += mob.h * .6;
  markPoint.project(cam);
  const x = (markPoint.x+1)*w/2, y = (1-markPoint.y)*h/2;
  mark.hidden = markPoint.z>1 || x<46 || x>w-46 || y<112 || y>h-90;
  if (!mark.hidden) mark.style.transform = 'translate('+Math.round(x)+'px,'+Math.round(y)+'px) translate(-50%,-50%)';
};
// A field uses local coordinates. The scrolling Road's z anchor stays frozen
// until the hero rejoins it. Pick the visible atlas triangles after rebasing.
let inField=false, fieldSite=null;
const fieldGround=(x,z)=>G.terrain.local(fieldSite,x,z);
const ray=new T.Raycaster(), hit=V();
S.groundPoint = (x,y) => {
  if(!inField || S.busy) return null;
  ray.setFromCamera({x:2*x/w-1,y:1-2*y/h},cam);
  if(!W.intersect(ray,hit) || markPoint.copy(hit).project(cam).z>1) return null;
  return {x:hit.x,z:hit.z};
};
S.fieldScreen = (x,z,height=0) => {
  if(!inField || S.busy) return null;
  hit.set(x,G.terrain.local(fieldSite,x,z)+height,z).project(cam);
  return hit.z>1 || hit.z < -1 ? null : {x:(1+hit.x)*w/2,y:(1-hit.y)*h/2};
};
// Remote appearances use the same skinned bodies and equipment as the hero.
// All transforms here are presentation only, never copied into a save.
// The inn is a view of parked characters. Rendering never advances a job.
const houseGuests=new Map();
const residentRace={n_1:'human',n_2:'dwarf',n_3:'elf',n_5:'orc',n_6:'horned',n_7:'undead'};
const bell=new T.Group(),brassBell=new T.MeshStandardMaterial({color:0xffc264,metalness:.58,roughness:.31,emissive:0x512404});
for(const [geo,y] of [[new T.TorusGeometry(.085,.021,6,16),0],[new T.CylinderGeometry(.11,.22,.31,20),-.21],
  [new T.CylinderGeometry(.23,.26,.065,20),-.38],[new T.SphereGeometry(.064,12,8),-.45]]){
  const piece=new T.Mesh(geo,brassBell);piece.position.y=y;bell.add(piece);
}
bell.position.set(.35,3.17,2.52);bell.name='Nell’s bell';bell.visible=false;
W.site.sites.inn.add(bell);
// A small trestle and materials appear only for an actual workshop assignment.
const benches=[];
function workbench(i,person,actor,dir,c){
  const job=person.job;
  if(!job||job.left!=null||job.t0+job.n*job.T<=c.t)return;
  let table=benches[i];
  if(!table){
    table=benches[i]=new T.Group();scene.add(table);
    const block=(width,height,depth,x,y,z,color)=>{
      const mesh=new T.Mesh(new T.BoxGeometry(width,height,depth),new T.MeshStandardMaterial({color,roughness:.83}));
      mesh.position.set(x,y,z);table.add(mesh);return mesh;
    };
    block(1.06,.095,.53,0,.82,0,0x895433);
    for(const x of [-.42,.42])for(const z of [-.18,.18])block(.09,.8,.09,x,.4,z,0x583422);
    block(.45,.025,.39,-.19,.88,0,0xc2a271);
    for(let j=0;j<3;j++){
      const roll=new T.Mesh(new T.CylinderGeometry(.066,.066,.24,12),new T.MeshStandardMaterial({color:0xffe3b1}));
      roll.rotation.x=Math.PI/2;roll.position.set(.1+j*.13,.94,0);table.add(roll);
    }
  }
  table.visible=true;
  table.position.copy(actor.root.position);table.position.x-=dir*.32;table.position.z+=dir?.55:-.55;
  table.rotation.y=-dir*.52;
  const cycle=Math.floor((c.t-job.t0)/2.8);
  if(table.userData.cycle!==cycle){
    table.userData.cycle=cycle;
    actor.play('throw',.75,{legs:0,after:.7});
  }
}
function innCompany(c,dt){
  for(const table of benches)if(table)table.visible=false;
  const home=now==='inn'&&!c.preview&&!c.trip&&!c.fly&&G.ui.tab==='adv'&&G.ui.sub.adv==='now';
  bell.visible=!!(home&&c.at===1&&c.zones.n_1>=8);
  if(bell.visible)bell.rotation.z=.09*Math.sin(clock*3);
  const visitors=home?G.acct.chars.filter(w=>w!==c&&w.at===c.at&&G.road.parked(w)):[];
  if(home&&c.job)workbench(2,c,me,0,c);
  const story=home&&G.stories[G.PLACE[c.at]?.z];
  if(story&&story.home===c.at&&visitors.length<2&&G.zoneOK(c,G.ZONE[story.zone])){
    const [name,role]=story.speaker.split(' · ');
    visitors.push({id:'local-'+story.zone,name,role:role?.split(/ of | at /)[0],race:residentRace[story.zone]||c.race,
      body:'female',cls:'priest',spec:0,eq:{ch:'g/ch/c/3/6/1',fe:'g/fe/c/5/0/1'},local:true});
  }
  for(const [id,{actor,button}] of houseGuests)if(!visitors.some(v=>v.id===id)){
    actor.dispose();button.remove();houseGuests.delete(id);
  }
  visitors.forEach((person,i)=>{
    let spot=houseGuests.get(person.id);
    if(!spot){
      const actor=new Fighter(HEAVY.test(person.cls)?'hero':'foe',scene);
      const button=document.createElement('button');
      button.type='button';button.className='innGuest';
      button.dataset.a=person.local?'sheet':'innHero';button.dataset.v=person.local?'story':person.id;
      document.getElementById('app').append(button);
      spot={actor,button};houseGuests.set(person.id,spot);
    }
    const {actor,button}=spot;
    actor.dress(person).dye(person.local?'#a57b49':G.CLASSES[person.cls].col);
    const dir=i===0?-1:1;
    actor.root.position.set(dir*1.36,0,z-1.24);
    actor.root.rotation.y=dir*.62;
    actor.u.uNight.value=1-W.day;actor.update(dt);
    const busy=person.job&&person.job.t0+person.job.n*person.job.T>c.t;
    if(busy)workbench(i,person,actor,dir,c);
    const label=person.name+' · '+(person.local?person.role||'Local':busy?G.RECIPES[person.job.r].p:'Company');
    if(button.textContent!==label)button.textContent=label;
    const pos=actor.at('head',[0,.45,0]).clone().project(cam);
    button.hidden=!!G.ui.sheet||!actor.demo||pos.z>1||Math.abs(pos.x)>.96||Math.abs(pos.y)>.96;
    button.style.left=(pos.x+1)*50+'%';button.style.top=(1-pos.y)*50+'%';
  });
}

const travellers=new Map();
function releaseTraveller(id){
  const {actor,tag}=travellers.get(id);
  actor.dispose();
  releaseTag(tag);
  travellers.delete(id);
}
function releaseTag(tag){
  scene.remove(tag);
  tag.material.map.dispose();
  tag.material.dispose();
}
function nameplate(person,ally){
  const label=document.createElement('canvas');
  label.width=320; label.height=64;
  const ctx=label.getContext('2d');
  ctx.font='bold 38px sans-serif';
  ctx.textAlign='center';ctx.textBaseline='middle';
  const name=person.name.slice(0,24);
  const wide=Math.min(320,ctx.measureText(name).width+30);
  ctx.fillStyle='rgba(5,16,22,.82)';
  ctx.fillRect((320-wide)/2,4,wide,56);
  ctx.fillStyle=ally?'#a0edd7':'#ffb093';
  ctx.fillText(name,160,34,290);
  const map=new T.CanvasTexture(label);
  map.colorSpace=T.SRGBColorSpace;
  const sprite=new T.Sprite(new T.SpriteMaterial({map,fog:false,depthWrite:false}));
  scene.add(sprite);
  return sprite;
}
// Only the realm can expose a battle. Reuse the same hero if it is also
// present in the nearby list and remove both labels as soon as vision ends.
function hpLabel(tag,person,ally){
  const ratio=person.max>0?Math.max(0,Math.min(1,person.hp/person.max)):null;
  if(tag.userData.hp===ratio)return;
  tag.userData.hp=ratio;
  const map=tag.material.map,ctx=map.image.getContext('2d');
  ctx.clearRect(0,55,320,9);
  if(ratio!==null){
    ctx.fillStyle='#0d171e';
    ctx.fillRect(38,55,244,9);
    ctx.fillStyle=ally?'#63ddaf':'#fa7356';
    ctx.fillRect(40,56,240*ratio,7);
  }
  map.needsUpdate=true;
}
// Keep one pool for the primary quarry, its companions and surrounding
// wildlife. The same physical spawn can change from idle to observed combat.
const inhabitants=new Map();
// Project the rendered torso, not a ground marker. Only unclaimed bodies
// on this frame are valid, even while an observer's battle is in view.
S.fieldTargets=(includeOffscreen=false)=>{
  if(!inField||S.busy)return [];
  const targets=[],focal=h*cam.projectionMatrix.elements[5]/2;
  for(const [key,{actor,tag}] of inhabitants){
    if(tag||!actor.root.visible||actor.dis>.75)continue;
    hit.copy(actor.root.position);
    hit.y+=actor.h*.54;
    hit.applyMatrix4(cam.matrixWorldInverse);
    const depth=-hit.z;
    const target=key.startsWith('primary:')?{id:'primary',index:Number(key.slice(8))}:{id:Number(key)};
    if(depth>=cam.near&&depth<=cam.far)hit.applyMatrix4(cam.projectionMatrix);
    if(depth<cam.near||depth>cam.far||Math.abs(hit.x)>1||Math.abs(hit.y)>1){
      if(includeOffscreen)targets.push({...target,offscreen:true,depth});
      continue;
    }
    targets.push({...target,x:(1+hit.x)*w/2,y:(1-hit.y)*h/2,
      radius:Math.max(22,.56*actor.h*focal/depth),depth});
  }
  return targets.sort((a,b)=>a.depth-b.depth);
};
function detachBody(key){
  const {actor,tag}=inhabitants.get(key);
  if(tag)releaseTag(tag);
  actor.root.name='';
  inhabitants.delete(key);
  return actor;
}
function releaseBody(key){Beast.give(detachBody(key));}
// A resident crossing into a fight keeps the very same rig and animation.
S.claimResident=id=>inhabitants.has(String(id))?detachBody(String(id)):null;
const mobLabel=V(), allyLabel=V();
// Sample after interpolation so a moving actor follows the slope between ticks.
function placeActor(at,pos,x,z){
  pos.set(x,G.terrain.local(at,x,z),z);
}
function drawInhabitant(key,p,dt,battle,lens,at){
  const hero=battle && travellers.get(battle.hero.id);
  if(battle&&!hero){if(inhabitants.has(key))releaseBody(key);return;}
  let entry=inhabitants.get(key);
  const model=p.model||p.n;
  if(entry && (entry.model!==model || entry.type!==p.type)){
    releaseBody(key);entry=null;
  }
  if(!entry){
    const actor=takeCreature(p);
    placeActor(at,actor.root.position,p.x,p.z);
    actor.root.name='wildlife:'+key;
    actor.dis=actor.disTo=0;
    entry={actor,model,type:p.type};
    inhabitants.set(key,entry);
  }
  const {actor}=entry,pos=actor.root.position;
  if(!hero){
    if(entry.tag){releaseTag(entry.tag);entry.tag=null;}
    entry.heroHp=entry.mobHp=undefined;
    // Follow the simulation's samples. Blend short walking steps only,
    // never extrapolate a path past a stop or across a site change.
    const phase=(p.id%360)*2.39996;
    const speed=p.moving && p.speed>0?p.speed:0;
    const gap=Math.hypot(p.x-pos.x,p.z-pos.z);
    const continuous=entry.ready && gap<1.5;
    // Use the patrol pace between 100 ms world ticks. Catch up after a
    // delayed packet, but never let a stalled sample walk in place.
    const u=continuous&&speed&&gap>0?Math.min(1,dt*Math.max(speed/gap,8)):1;
    entry.still=gap>0||!continuous?0:entry.still+dt;
    placeActor(at,pos,pos.x+(p.x-pos.x)*u,pos.z+(p.z-pos.z)*u);
    const yaw=Number.isFinite(p.yaw)?p.yaw:phase+.32*Math.sin(actor.c.t*.73+phase);
    const turn=yaw-actor.root.rotation.y;
    actor.root.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(continuous?1-Math.exp(-dt*10):1);
    entry.ready=true;
    actor.vel.set(0,0,speed&&entry.still<.18?Math.max(.51,speed):0);
    actor.update(dt);
    return;
  }
  entry.ready=false;
  if(!entry.tag)entry.tag=nameplate({name:G.t(p.n)},false);
  const dx=p.x-pos.x,dz=p.z-pos.z,d=Math.hypot(dx,dz);
  const u=d>9||d<.025?1:Math.min(1,dt*9/d);
  placeActor(at,pos,pos.x+dx*u,pos.z+dz*u);
  actor.root.rotation.y=p.yaw;
  actor.vel.set(0,0,d>.06?5:0);
  // React to reported health changes only. Never simulate another fight.
  if(p.hp<entry.mobHp){
    actor.play('hit');
    hero.actor.play('diag',.14);
    spark(actor.at('chest'),7,[1,.55,.17]);
  }
  if(battle.hero.hp<entry.heroHp){
    actor.play('attack');
    hero.actor.play('hitA',.05);
    spark(hero.actor.at('chest'),6,[1,.28,.1]);
  }
  entry.mobHp=p.hp;
  entry.heroHp=battle.hero.hp;
  actor.update(dt);
  entry.tag.position.copy(actor.at('head',[0,1,0]));
  entry.tag.scale.copy(hero.tag.scale);
  // In melee the two plaques often project onto the same few pixels.
  // Stack them in screen space without moving either combatant.
  mobLabel.copy(entry.tag.position).project(lens);
  allyLabel.copy(hero.tag.position).project(lens);
  if(Math.abs(mobLabel.x-allyLabel.x)*w<190 && Math.abs(mobLabel.y-allyLabel.y)*h<44){
    mobLabel.y=allyLabel.y+44/h;
    entry.tag.position.copy(mobLabel.unproject(lens));
  }
  hpLabel(entry.tag,p,false);
}
function drawTravellers(c,dt,battles,lens,at,pose){
  const seen=new Set();
  const peers=G.explore.peers(c);
  for(const p of battles.length?[...battles.map(b=>b.hero),...peers]:peers){
    // The next leg can begin before the realm refreshes the last passenger list.
    if(seen.has(p.id)||p.crossing||pose.air&&(p.x-pose.x)**2+(p.z-pose.z)**2>65**2)continue;
    if(p.id===c.id||!Number.isFinite(p.x)||!Number.isFinite(p.z)||
        !Object.hasOwn(G.CLASSES,p.cls)||!Object.hasOwn(G.RACES,p.race))continue;
    const kind=HEAVY.test(p.cls)?'hero':'foe';
    let t=travellers.get(p.id);
    if(t&&t.actor.kind!==kind){releaseTraveller(p.id);t=null;}
    if(!t){
      const actor=new Fighter(kind,scene);
      placeActor(at,actor.root.position,p.x,p.z);
      actor.root.name='traveller:'+p.id;
      t={actor,tag:nameplate(p,p.f===c.f),yaw:Math.PI};
      travellers.set(p.id,t);
    }
    seen.add(p.id);
    const {actor,tag}=t,pos=actor.root.position;
    actor.dress(p).dye(G.CLASSES[p.cls].col);
    const dx=p.x-pos.x,dz=p.z-pos.z,d=Math.hypot(dx,dz);
    if(Number.isFinite(p.yaw))t.yaw=p.yaw;
    else if(d>.06)t.yaw=Math.atan2(dx,dz);
    const turn=t.yaw-actor.root.rotation.y;
    actor.root.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*14);
    const jump=d>9, u=jump||d<.025?1:Math.min(1,dt*7/d);
    if(jump)actor.cape.first=true;
    placeActor(at,pos,pos.x+dx*u,pos.z+dz*u);
    actor.vel.set(0,0,d>.06&&!jump?5:0);
    actor.u.uNight.value=1-W.day;
    actor.update(dt,fieldGround);
    tag.position.copy(actor.at('head',[0,.55,0]));
    tag.visible=!!actor.demo;
    hpLabel(tag,p,true);
    const width=tag.position.distanceTo(lens.position)*Math.tan(lens.fov*Math.PI/360)*190/h;
    tag.scale.set(width,width*.2,1);
  }
  for(const id of travellers.keys())if(!seen.has(id))releaseTraveller(id);
}
// Orbit a point just ahead of the player. Yaw is measured clockwise from
// north, independent of the direction the character is currently walking.
// Field combat uses the same heading and eases the framing around both bodies.
let orbit=null;
// Raise a low orbit over intervening ridges. Keep the simulation's yaw,
// pitch and player position intact. A null site is a non-atlas free camera.
function clearSight(lens,at,x,y,z){
  const eye=lens.position, dx=eye.x-x, dz=eye.z-z;
  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.32));
  for(let i=1;i<=steps;i++){
    const t=i/steps;
    const floor=G.terrain.local(at,x+t*dx,z+t*dz);
    eye.y=Math.max(eye.y,y+(floor+.32-y)/t);
  }
}
S.atlasCamera=(lens,pose,foe=null,blend=0,dt=0,at=null)=>{
  const aspect=w/h, portrait=Math.min(1,Math.max(0,(1.22-aspect)/.68));
  const dx=foe?foe.x-pose.x:0, dz=foe?foe.z-pose.z:0;
  const u=blend*blend*(3-2*blend), x=pose.x+dx*u*.48, z=pose.z+dz*u*.48;
  lens.clearViewOffset();
  lens.aspect=aspect;
  lens.fov=54+17*portrait;
  const height=7.1+1.45*portrait, back=9.1+2.8*portrait;
  const yaw=Number.isFinite(pose.cameraYaw)?pose.cameraYaw:0;
  const pitch=Number.isFinite(pose.cameraPitch)?Math.max(.13,Math.min(1.35,pose.cameraPitch))
    :Math.atan2(height-.58,back+.62);
  if(!orbit||orbit.id!==pose.id||!dt||S.calm||S.manual)orbit={id:pose.id,yaw,pitch};
  else{
    const a=1-Math.exp(-25*dt),turn=yaw-orbit.yaw;
    orbit.yaw+=a*Math.atan2(Math.sin(turn),Math.cos(turn));
    orbit.pitch+=a*(pitch-orbit.pitch);
  }
  // Fit the separation in screen axes, including a broadside ranged pull.
  const sx=Math.sin(orbit.yaw),sz=-Math.cos(orbit.yaw);
  const across=Math.abs(-sz*dx+sx*dz),along=Math.abs(sx*dx+sz*dz);
  const scale=1+u*(Math.max(.64,(across+2.4)/(aspect*(9+6*portrait)),(along+3)/9)-1);
  // Keep the opening desktop pitch through the first combat orbit.
  const minTilt=G.terrain.desktopPitch(at,w,h)??.48;
  const tilt=orbit.pitch+u*(Math.max(minTilt,Math.min(.95,orbit.pitch))-orbit.pitch);
  const dist=Math.hypot(height-.58,back+.62)*scale;
  const ahead=.62-u*(1.1+portrait*1.1),offset=ahead-dist*Math.cos(tilt);
  const ground=at==null?0:G.terrain.local(at,pose.x,pose.z);
  const center=foe&&at!=null?ground+u*.48*(G.terrain.local(at,foe.x,foe.z)-ground):ground;
  lens.position.set(x+offset*sx,center+.58+dist*Math.sin(tilt),z+offset*sz);
  const cavern=G.hollows?.level(at,pose.x);
  let aimHeight=.58;
  if(cavern){
    // Walk the sightline once. The rendered wall bulges past the walking
    // contour, and wall props extend further. Ease the margin in so heroes
    // standing against a wall can still turn the lens toward open ground.
    const eye=lens.position,dx=eye.x-pose.x,dz=eye.z-pose.z;
    const distance=Math.hypot(dx,dz),steps=Math.max(1,Math.ceil(distance/.22));
    let f=1,previous;
    for(let i=0;i<=steps;i++){
      const t=i/steps,pad=Math.min(1.67,.32+distance*t*.43);
      const room=G.hollows.clearance(cavern,pose.x-cavern.base+t*dx,pose.z+t*dz)-pad;
      if(room<0){
        f=i?(i-1+previous/(previous-room))/steps:0;
        break;
      }
      previous=room;
    }
    eye.x=pose.x+dx*f;eye.z=pose.z+dz*f;
    eye.y=Math.min(ground+6.3,ground+1.85+(eye.y-ground-1.85)*f);
    // Framing the feet at arm's length hides the exit ahead. Lift the
    // target towards eye height as the camera retracts into a short bend.
    aimHeight+=Math.max(0,1-distance*f/10)*1.38;
  }
  if(at!=null){
    clearSight(lens,at,pose.x,ground+.48,pose.z);
    // The opposite wall can hide a ranged target even when the hero is clear.
    // Release that constraint as the player takes over the combat camera.
    if(foe&&u>0){
      const start=lens.position.y;
      clearSight(lens,at,foe.x,G.terrain.local(at,foe.x,foe.z)+.72,foe.z);
      lens.position.y=start+u*(lens.position.y-start);
    }
  }
  lens.lookAt(x+ahead*sx,center+aimHeight,z+ahead*sz);
  lens.updateProjectionMatrix();
  lens.updateMatrixWorld();
};
// Both exploration and combat see the same site and the same neighbours.
// Cull by distance and camera. Hidden server entries never get a body.
const frustum=new T.Frustum(), clip=new T.Matrix4(), bounds=new T.Sphere();
S.atlasView=(c,pose,lens,dt,field,combatants=[],engaged,elapsed=0)=>{
  const time=field?(field.time??c.t)+elapsed:c.t;
  const at=field?field.at:pose.air?pose.at:c.trip.at;
  const site=!pose.air&&c?.trip?.at===at;
  const pack=site && (!field||field.spawn>1000) ? G.road.visiblePack(c) : null;
  const primary=pack?.m||[], senses=site?G.road.senses(c,primary):[];
  const seen=new Set(), battles=[], visible=[];
  frustum.setFromProjectionMatrix(clip.multiplyMatrices(lens.projectionMatrix,lens.matrixWorldInverse));
  const visit=(key,p,battle)=>{
    if(battle)p=battle.mob;
    if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.z))return;
    const d=(pose.x-p.x)**2+(pose.z-p.z)**2;
    if(d>35**2)return;
    bounds.center.set(p.x,1+G.terrain.local(at,p.x,p.z),p.z);
    bounds.radius=inhabitants.has(key)?5:3;
    if(!frustum.intersectsSphere(bounds))return;
    seen.add(key);
    visible.push({key,p,battle});
    if(battle)battles.push(battle);
  };
  if(pack?.battle)visit('primary:0',null,pack.battle);
  else senses.forEach((sense,i)=>visit('primary:'+i,{...primary[i],...sense,id:at*5+i}));
  if(site||pose.air)for(const p of G.road.neighbors(c,pose,time)){
    if(p.id!==field?.spawn&&!engaged?.has(p.id))visit(String(p.id),p,p.battle);
  }
  let released=false;
  for(const key of inhabitants.keys())if(!seen.has(key)){releaseBody(key);released=true;}
  if(site||pose.air)drawTravellers(c,dt,battles,lens,at,pose);
  else for(const id of travellers.keys())releaseTraveller(id);
  for(const {key,p,battle} of visible)drawInhabitant(key,p,dt,battle,lens,at);
  const focus=pose.air?[]:[pose,...combatants];
  for(const {actor} of inhabitants.values())focus.push(actor.root.position);
  for(const {actor} of travellers.values())focus.push(actor.root.position);
  W.explore({id:at,clock:c.t,pose,eye:lens.position,focus,lens});
  details.update(c,at,pose);
  if(released)Beast.trim();
};
function clearAtlas(){
  for(const key of inhabitants.keys())releaseBody(key);
  for(const id of travellers.keys())releaseTraveller(id);
  details.hide();
  W.explore(null);
}
// Drift is a presentation-only offset applied to the rendered lens. Never
// change a travel heading, saved field camera, target or simulation clock.
const drift=()=>S.watchDrift&&!S.calm;
const fieldCamera = (pose,c,dt) => {
  const zoom=G.shrine?.active?1:pose.cameraZoom||1;
  cam.zoom=S.calm||S.manual||Math.abs(zoom-cam.zoom)<.001?zoom:
    cam.zoom+(zoom-cam.zoom)*(1-Math.exp(-16*dt));
  S.atlasCamera(cam,pose,null,0,dt,c.trip.at);
  if(drift()&&!c.trip?.roam){
    const angle=.36*Math.sin(clock*.12),offset=cam.position;
    const x=offset.x-pose.x,z=offset.z-pose.z;
    offset.x=pose.x+x*Math.cos(angle)-z*Math.sin(angle);
    offset.z=pose.z+x*Math.sin(angle)+z*Math.cos(angle);
    offset.y+=.48*Math.sin(clock*.16);
    const targetY=me.root.position.y+.72;
    clearSight(cam,c.trip.at,pose.x,targetY,pose.z);
    cam.lookAt(pose.x,targetY,pose.z);
    cam.updateMatrixWorld();
  }
  G.shrine?.camera(c,pose,cam,dt);
  S.atlasView(c,pose,cam,dt);
};
const leaveField = field => {
  if (!inField) return;
  G.shrine?.reset();
  cam.userData.airScale=1;
  cam.zoom=1;cam.updateProjectionMatrix();
  inField=false;
  fieldSite=null;
  orbit=null;
  // A field fight claims the actual walking rigs before the next atlas
  // pass releases any unclaimed bodies.
  if(!field)clearAtlas();
  frame();
  me.root.position.set(0,0,z);
  me.root.rotation.set(0,Math.PI,0);
  me.vel.set(0,0,0);
  me.v.set(0,0,0);
  me.cape.first=true;
  if(attire) attire.petAt=null;
  if(!field)others(cur,now);
};
let passageView,flightView,flying=false;
S.deckBattle=(c,leg)=>{
  const time=travelTime(c,leg.from,leg.to,leg.board,leg.end);
  const pose=G.road.vesselPose(leg,time);
  passageView??=G.makePassageView(scene,cam);
  flightView?.clear();
  const hull=passageView.battle(pose,time);
  return {...pose,y:hull.position.y+.61};
};
const draw = dt => {
  clock += dt; const c = cur; if (!me || !c) return;
  if(resizePending){resizePending=false;size();}
  const t=c.trip;
  const leg=c.fly&&!c.preview&&G.road.transit(c);
  if(flying&&flying!==leg?.kind){
    flightView?.clear();passageView?.clear();
    if(!leg)clearAtlas();
    frame();flying=false;legClock=null;me.cape.first=true;
  }
  if(leg){
    innCompany(c,dt);
    leaveField();S.modelStatus(me.demo?null:me);canvas.style.visibility='';
    U.dark.value=U.hurt.value=0;
    flying=leg.kind;
    const time=travelTime(c,leg.from,leg.to,leg.board??leg.t0,leg.end);
    const pose=G.road.travelPose(c,time);
    if(leg.vessel)pose.waiting=c.t<leg.board;
    W.lantern.intensity=W.burst.intensity=0;
    me.u.uNight.value=1-W.day;
    const paint=()=>{
      S.atlasView(c,pose,cam,dt);
      W.update(dt,pose.z,cam,false);
      U.day.value=W.day;U.t.value=clock;
      post.render(scene,cam);
    };
    if(leg.kind==='flight'){
      flightView??=G.makeFlightView(scene);
      flightView(pose,me,cam,dt,w/h,S.calm,paint);
    }else{
      passageView??=G.makePassageView(scene,cam);
      passageView(c,me,pose,time,dt,w/h,S.calm,paint);
    }
    return;
  }
  // Settlement and the next server tick can be separate frames. Remain at
  // the recorded position until the expedition resumes accepting input.
  const recovering=t?.fieldPos && t.enterField && t.phase==='work' && !c.preview &&
    !G.road.busy(c) && G.ui.dock() && c.ph?.k!=='ghost';
  const road=roadPose(c);
  if(road)Object.assign(road,{id:c.id},G.explore?.camera(c));
  const pose=road || G.explore?.view(c) || (recovering?{...t.fieldPos,...G.explore?.camera(c),yaw:me.root.rotation.y,moving:false}:null);
  if(pose) {
    if(!inField||fieldSite!==c.trip.at){
      fieldSite=c.trip.at;
      me.cape.first=true;
      if(attire) attire.petAt=null;
      inField=true;
    }
    moving=pose.moving;
    me.vel.set(0,0,moving?(pose.speed??5):0);
    if(moving) {
      const foot=Math.floor(me.walk/Math.PI);
      if(step!==foot){step=foot; dust(V(pose.x,G.terrain.local(fieldSite,pose.x,pose.z),pose.z),2); if(S.sound)Sound.play('step');}
    }
  } else leaveField();
  if (!pose && moving) { me.mode = 'walk'; z -= 1.17 * dt; const s = Math.floor((me.walk + 1.2) / Math.PI); if (s !== step) { step = s; dust(V(0, 0, z - .2), 2); if (S.sound) Sound.play('step'); } } else me.mode = 'guard';
  // Keep creation on the loading screen until its first complete frame.
  if(c.preview && !me.demo){
    S.modelStatus(me);
    canvas.style.visibility='hidden';
    return;
  }
  if(canvas.style.visibility)canvas.style.visibility='';
  S.modelStatus(!me.demo?me:now==='rival' && foe && !foe.demo?foe:null);
  const stepTime=Math.min(Math.max(0,dt-freeze),pending?pending.wait:dt);
  freeze=Math.max(0,freeze-dt);
  follow+=stepTime;
  const phase=follow<plantAt?follow/plantAt:1+Math.min(1,(follow-plantAt)/.31);
  const drive=S.calm?0:Math.sin(Math.PI*.5*phase)**2;
  me.plant=drive;
  const reach=.31*drive*me.root.scale.x;
  if(pose) {
    placeActor(fieldSite,me.root.position,pose.x,pose.z);
    if(road){
      // The route already smooths bends. Face the first step immediately,
      // keeping the last heading when the approach reaches its stop.
      if(road.speed>0)me.root.rotation.set(0,road.yaw,0);
    }else{
      const turn=pose.yaw-me.root.rotation.y;
      me.root.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*16);
    }
  } else {
    me.root.position.z = z-reach; me.root.rotation.y += ((c.preview ? (c.closeup?0:.1)+(c.turn||0) : now === 'camp' ? Math.PI + .55 : Math.PI) - me.root.rotation.y) * Math.min(1, dt * (c.preview?12:3));
  }
  me.gust = moving ? 1.2 : .7; me.u.uNight.value = c.preview ? 0 : 1 - W.day; me.update(stepTime,pose?fieldGround:null); drawClass(stepTime); if (foe && (foe.dis < .98 || foe.disTo < 1)) foe.update(dt); if (mob) mob.update(stepTime); mill(dt);
  kick*=Math.exp(-dt*12);
  if(pending && (pending.wait-=stepTime)<=0){
    contact(pending);pending=null;
  }
  for (const b of bolts) { b.t += dt; const u = Math.min(1, b.t / b.d), p = b.from.clone().lerp(b.to, u); for (let i = 0; i < 3; i++) FX.add(p.x + rnd(-.04, .04), p.y + rnd(-.04, .04), p.z, rnd(-.3, .3), rnd(-.3, .3), .4, {l:.28, c:b.c, s:.12, glow:2}); if (u >= 1) { spark(b.to, 12, b.c, 3.4); b.done = 1; } } bolts = bolts.filter(b => !b.done);
  tense += (tenseTo - tense) * Math.min(1, dt * 1.5); U.hurt.value = tense * .3 + (c.hp != null && G.cur(c).hp && c.hp / G.cur(c).hp < .25 ? .25 : 0); U.dark.value = Math.max(0, U.dark.value - dt * 1.6); U.day.value = W.day; U.t.value = clock;
  const lp = me.at('pelvis', [.3, .12, .3]), atHome = now === 'inn' || now === 'camp'; W.lantern.position.set(lp.x + .95, me.root.position.y + (moving ? 1.16+.04*Math.sin(me.walk*2) : 1.5), (pose?.z ?? z) + (moving?.64:-1.25)); W.lantern.intensity = (atHome ? 1 : 4.4) * (1 - W.day * .85) * (1 + .09 * Math.sin(clock * 11) + .06 * Math.sin(clock * 23.7)); W.burst.intensity *= Math.exp(-dt * 9);
  const k = 1 - Math.exp(-dt * C.k), wob = S.calm ? 0 : 1; C.p.lerp(C.tp, k); C.l.lerp(C.tl, k); C.f += (C.tf - C.f) * k; shake = Math.max(0, shake - dt * 2.4); const q = S.calm ? 0 : shake * shake * .08, wide = Math.max(0, w * (1 - S.cover.x) / h - .75);
  cam.position.set(C.p.x + q * Math.sin(clock * 47) + .04 * wob * Math.sin(clock * .5), C.p.y + q * Math.sin(clock * 53) + .03 * wob * Math.sin(clock * .7) + (moving ? .012 * wob * Math.sin(me.walk * 2) : 0), C.p.z * (1 - Math.min(.12, wide * .12) + S.cover.y * .5) + z); pv.set(C.l.x, C.l.y, C.l.z + z); cam.lookAt(pv); cam.fov = C.f * (1 - Math.min(.16, wide * .16)); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  // A lateral shot needs more horizontal space than a narrow dock permits.
  // Orbit the same focus instead of simply zooming out to tiny figures.
  const narrow=Math.min(1,Math.max(0,(1.04-w*(1-S.cover.x)/h)/.54));
  if(narrow && (now==='fight'||now==='dungeon')){
    cam.position.x-=narrow*(attire?.now ? 1.22 : castFor(c)?2.38:mob?.size>1.2?1.05:1.53);
    if(attire?.now) cam.position.z+=narrow*.78;
    if(attire?.petKind){ cam.position.z+=narrow*1.05; pv.x+=narrow*.2; }
    cam.position.z+=narrow*2.13;
    cam.position.y+=narrow*.58;
    pv.z-=narrow*.46;
    cam.lookAt(pv);cam.updateMatrixWorld();
  }
  if(now==='inn'){
    const inn=W.site.sites.inn;
    inn.position.x=inn.at[0]-(c.preview?1.42:0);
  }
  if(c.preview) {
    const scale=me.root.scale.x, area=1-S.cover.y;
    const rise=me.L.th+me.L.sh-.92, center=(1.01+rise*.55)*scale;
    const d=(S.cover.y>.3?3.84:S.cover.y?4.57:4.32)*(.32+.68*scale)/area;
    if(c.closeup) {
      frameHead(me,cam,area,c.race);
    } else {
      cam.position.set(-.18*d,center+.19*scale,z+d); cam.lookAt(0,center,z);
    }
    if(!c.closeup)cam.fov=39;
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    W.lantern.position.set(-1,2*scale,z+1.7); W.lantern.intensity=5.2;
  } else if (S.cover.y>.2) {
    cam.fov=Math.min(87,cam.fov*(1+S.cover.y*1.28));
    cam.lookAt(pv.x,Math.min(1.04,pv.y),pv.z);
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  if(kick>.001){
    cam.fov*=1-.078*kick;
    cam.rotateZ(-.024*kick);
    cam.updateProjectionMatrix();cam.updateMatrixWorld();
  }
  if(!pose&&drift()&&!c.preview){
    const center=me.root.position;
    const a=.21*Math.sin(clock*.13),x=cam.position.x-center.x,d=cam.position.z-center.z;
    cam.position.x=center.x+Math.cos(a)*x-Math.sin(a)*d;
    cam.position.z=center.z+Math.sin(a)*x+Math.cos(a)*d;
    cam.position.y+=.14*Math.sin(clock*.23);
    cam.lookAt(pv);
    cam.updateMatrixWorld();
  }
  if(pose) fieldCamera(pose,c,dt);
  innCompany(c,dt);
  post.impact.update(dt,cam);
  pickup();
  W.update(dt, pose?.z ?? z, cam, now === 'inn'); W.flake(FX, pose?.z ?? z, dt, pose?.x); W.site.puff(FX, dt); FX.update(dt); if(c.preview&&c.closeup) {
    const output=R.outputColorSpace;
    // Share the exact animated actor with the fitting room. The world clock
    // keeps advancing behind it and the live equipment never changes.
    fitting.add(me.root);
    const focus=me.at('head',[0,.045,0]);
    portraitKey.target.position.copy(focus);
    portraitKey.position.copy(focus).add(keyOffset);
    backdrop.position.copy(cam.position).add(cam.getWorldDirection(new T.Vector3()).multiplyScalar(Math.max(6,cam.position.distanceTo(focus)+1.5)));
    backdrop.quaternion.copy(cam.quaternion);
    try {
      R.outputColorSpace=T.SRGBColorSpace; portraitPass.render(fitting,cam);
    } finally { scene.add(me.root); R.outputColorSpace=output; }
  } else {
    if(pose)scene.fog.density*=cam.userData.airScale||1;
    const focus=c.preview?cam.position.distanceTo(me.root.position):0;
    const streak=road?.moving&&!S.calm?Math.min(.027,(road.speed??5)*.003):0;
    post.render(scene,cam,focus,streak);
  }
  placeMark();
  numbers.draw(dt);
};
// Keep input and simulation independent of the number of pictures painted.
// At rest there is no reason to redraw a full postprocessed scene at 120 Hz.
let then=0,batch=[],touched=performance.now(),nextFrame=0;
const wake=()=>{touched=performance.now();nextFrame=0;};
addEventListener('pointerdown',()=>{wake();pace.forget();},{passive:true});
addEventListener('pointermove',e=>{if(e.buttons)wake();},{passive:true});
addEventListener('keydown',wake);
addEventListener('visibilitychange',wake);
const loop = t => {
  requestAnimationFrame(loop);
  if(S.paused||document.hidden||!cur||S.manual){then=t;batch=[];nextFrame=0;return;}
  const calm=t-touched>4000&&!moving&&!G.explore?.view(cur)?.moving&&
    !cur.trip?.pull&&!cur.F?.m?.cast&&cur.ph?.k!=='fight';
  const step=1000/(calm?24:60);
  if(t+.8<nextFrame)return;
  nextFrame=nextFrame&&t-nextFrame<step?nextFrame+step:t+step;
  const ms=t-then;then=t;
  draw(Math.min(.05,ms/1000));
  if(calm||ms>250){batch=[];return;}
  batch.push(ms);
  if(batch.length>=50){batch.sort((a,b)=>a-b);pace.judge(batch[25],true);batch=[];}
};
// A separate, lit turntable keeps looking at equipment from interfering with combat.
const studio = new T.Scene(), lens = new T.PerspectiveCamera(32,1,.05,20);
studio.background = new T.Color(0x14212a);
studio.environment = scene.environment;
studio.add(new T.HemisphereLight(0xe0eaff,0x795035,1.5));
for(const [x,y,z,color,power] of [[-2,3,3,0xffe6c0,2.7],[2,2,-2,0x8abfff,3.8],[1,0,2,0xffbc82,.65]]) {
  const light=new T.DirectionalLight(color,power); light.position.set(x,y,z); studio.add(light);
}
// A long portrait lens keeps the near cheek and muzzle in proportion.
// Neutralize the guard pose on the preview rig only. The turntable still
// rotates the whole actor, so the hair and accessories follow the head.
function frameHead(actor,camera,area,race){
  actor.B.head.quaternion.identity();
  actor.B.head.updateMatrixWorld(true);
  const size=actor.L.head, scale=actor.root.scale.x*size;
  const target=actor.at('head',[0,.115*size,actor.demoLean||0]);
  const height=(race==='horned'?.635:race==='troll'?.66:.584)*scale/area;
  camera.fov=14;
  camera.position.copy(target);
  camera.position.z+=height/(2*Math.tan(camera.fov*Math.PI/360));
  camera.lookAt(target);
}
const fitting=studio.clone(), portraitPass=Ink.studio(R);
fitting.environment=scene.environment;
const portraitKey=fitting.children.find(l=>l.isDirectionalLight);
const keyOffset=new T.Vector3(-2.4,3.8,3.2);
portraitKey.castShadow=true;
portraitKey.shadow.mapSize.set(1024,1024);
Object.assign(portraitKey.shadow.camera,{left:-.85,right:.85,top:.85,bottom:-.85,near:3.5,far:8});
portraitKey.shadow.camera.updateProjectionMatrix();
portraitKey.shadow.bias=-.00032;
portraitKey.shadow.normalBias=.0023;
portraitKey.shadow.radius=1.9;
fitting.add(portraitKey.target);
// Cool painted canvas behind the rim light. The soft pool stays centered on
// the hero even as the editor switches between side and bottom layouts.
const backdrop=new T.Mesh(new T.PlaneGeometry(36,18),new T.ShaderMaterial({
  vertexShader:`varying vec2 pos;void main(){pos=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 pos;
    void main(){
      float n=fract(sin(dot(floor(pos*122.),vec2(36.3,91.7)))*4489.3);
      float light=exp(-dot(pos,pos)*.44);
      vec3 paint=mix(vec3(.005,.009,.018),vec3(.049,.117,.138),light);
      gl_FragColor=vec4(paint*(.88+.24*n),1.);
      #include <colorspace_fragment>
    }`
}));
fitting.add(backdrop);
// Both portrait canvases are snapshots. Repaint once on arrival even
// when the equipment tab has paused the road or the UI timer is idle.
const pendingPortrait=new WeakMap();
function deferPortrait(c,to,paint){
  if(DemoBodies.ready(c)){
    pendingPortrait.delete(to);
    return false;
  }
  const id=DemoBodies.id(c);
  if(pendingPortrait.get(to)?.id===id){
    pendingPortrait.get(to).paint=paint;
    return true;
  }
  to.getContext('2d').clearRect(0,0,to.width,to.height);
  // A HUD refresh must not hammer a failed URL. The actor owns Retry.
  if(DemoBodies.failed(id)){delete to.dataset.on;return true;}
  const job={id,paint};
  pendingPortrait.set(to,job);
  DemoBodies.request(id).then(asset=>{
    if(pendingPortrait.get(to)!==job)return;
    pendingPortrait.delete(to);
    if(asset && to.isConnected && !S.busy)job.paint();
    else delete to.dataset.on;
  });
  return true;
}
let doll, angle=.26;
S.portrait = (to,delta=0) => {
  if (!cur || !to.clientWidth || S.busy) return;
  if(deferPortrait(cur,to,()=>S.portrait(to)))return;
  const kind=HEAVY.test(cur.cls)?'hero':'foe';
  if(doll?.kind!==kind) { doll?.dispose(); doll=new Fighter(kind,studio); }
  doll.dress(cur); angle+=delta; doll.root.rotation.y=angle;
  doll.cape.first=true; doll.update(.016);
  const a=to.clientWidth/to.clientHeight, scale=doll.root.scale.x;
  const w2=Math.min(canvas.width,canvas.height*a), h2=w2/a;
  lens.aspect=canvas.width/canvas.height;
  lens.fov=32;
  const distance=4.62*(.32+.68*scale)*canvas.height/h2;
  lens.position.set(0,1.16*scale,distance); lens.lookAt(0,(1.08+(doll.L.th+doll.L.sh-.92)*.5)*scale,0); lens.updateProjectionMatrix();
  const output=R.outputColorSpace;
  R.outputColorSpace=T.SRGBColorSpace; portraitPass.render(studio,lens);
  to.width=to.clientWidth*2; to.height=to.clientHeight*2;
  to.getContext('2d').drawImage(canvas,(canvas.width-w2)/2,(canvas.height-h2)/2,w2,h2,0,0,to.width,to.height);
  R.outputColorSpace=output; draw(0);
};
// Cache the small portrait on a separate canvas. A timer repaint only copies pixels.
let faceKey;
const thumb=document.createElement('canvas');
thumb.width=thumb.height=144;
S.face=(c,to)=>{
  if(S.busy || !canvas.height || !canvas.width) return;
  if(deferPortrait(c,to,()=>S.face(c,to)))return;
  const key=[c.race,c.body,c.cls,...Object.values(G.look(c)),c.eq.he,c.eq.sh,c.eq.ch,c.eq.ne].join('|');
  if(faceKey!==key){
    const kind=HEAVY.test(c.cls)?'hero':'foe';
    if(doll?.kind!==kind){doll?.dispose();doll=new Fighter(kind,studio);}
    doll.dress({...c,eq:{he:c.eq.he,ch:c.eq.ch,sh:c.eq.sh,ne:c.eq.ne}});
    doll.root.rotation.y=0; doll.update(.016);
    const d=Math.min(canvas.width,canvas.height);
    lens.aspect=canvas.width/canvas.height;
    frameHead(doll,lens,d/canvas.height,c.race);
    lens.updateProjectionMatrix();
    const output=R.outputColorSpace;
    R.outputColorSpace=T.SRGBColorSpace; portraitPass.render(studio,lens);
    thumb.getContext('2d').drawImage(canvas,(canvas.width-d)/2,(canvas.height-d)/2,d,d,0,0,144,144);
    R.outputColorSpace=output; faceKey=key; draw(0);
  }
  to.getContext('2d').drawImage(thumb,0,0);
};
// One moment of a fight between players, as combat.js logs it
S.duel = x => { if (!me || !foe) return; const mine = x.who === 'a', f = mine ? me : foe, o = mine ? foe : me, cast = mine && cur ? CAST[cur.cls] : cur && cur.trip && cur.trip.hunted && CAST[cur.trip.hunted.foe.cls], A = Combat.A[x.ab] || {}, ranged = A.range && A.range[1] > 10;
  if (x.k === 'use' || x.k === 'windup' || x.k === 'castEnd') { if (cast && ranged) { f.play('throw', .16); bolt(f.at('wR', [0, .1, 0]), o.at('chest'), cast); } else if (!A.self) f.play(x.k === 'windup' ? 'chop' : ['diag', 'slice'][Math.floor(rnd(0, 2))], x.k === 'windup' ? A.windup : .14); if (S.sound && !A.self) Sound.play('whoosh'); }
  else if (x.k === 'hit') { const p = o.at('chest', [0, .4, .1]); if (x.dmg >= 1) num((mine ? '' : '-') + G.ui.n(x.dmg), p, mine ? x.crit ? 'crit' : 'hit' : 'took'); else num('blocked', p, 'miss'); if (x.ab !== 'swing' || x.crit) { o.play(Math.random() < .5 ? 'hitA' : 'hitB', .05); o.push(rnd(-.4, .4), mine ? -.8 : .8); } spark(o.at('chest'), x.crit ? 14 : 6, x.blocked ? [1.6, 1.4, .8] : [1.3, .25, .1]); shake = Math.max(shake, mine ? .2 : .5); if (S.sound) Sound.play(x.blocked ? 'parry' : 'flesh'); }
  else if (x.k === 'heal') num('+' + G.ui.n(x.amt), f.at('chest', [0, .5, .1]), 'heal'); else if (x.k === 'miss') num(x.why === 'dodge' ? 'dodged' : x.why === 'range' ? 'too far' : 'missed', o.at('chest', [0, .4, .1]), 'miss'); else if (x.k === 'guard') f.guarding = x.on; else if (x.k === 'stun') { f.stun = true; setTimeout(() => { f.stun = false; }, x.sec * 1000); } };
// Hands the world over to a fight (scene/duel.js) and takes it back afterwards: everyone here steps out of the picture
S.lend = (v,field) => { passageView?.clear(); if(v) leaveField(field); else if(field)clearAtlas(); canvas.style.visibility=''; S.modelStatus(null); S.busy = v; if (v) attire?.clear(); const all = [me, foe].filter(Boolean); for (const f of all) { f.root.visible = !v; f.cape.mesh.visible = f.trR.mesh.visible = f.trL.mesh.visible = false; } if (mob) mob.root.visible = !v; for (const o of crowd) if (v) Beast.give(o.b); if (v) { crowd = []; crowdKey = ''; if (cueEl) { cueEl.remove(); cueEl = null; } cueOf = 0; } if (props) props.visible = !v;
  resetBeat(); numbers.reset();
  if (v) return {scene, cam, W, FX, post, R, z, pace:LEVELS}; look = ''; resite = true; if (me) me.cape.first = true; bolts = []; shake = 0; for (const k of ['grey', 'zoom', 'ab', 'hurt']) U[k].value = 0; U.flash.value.set(0, 0, 0); U.dark.value = field ? 0 : 1; W.arena(null); W.storm(0); W.calm(R); W.burst.intensity = 0; W.moon.target.position.x = 0; requestSize(); if (cur) S.look(cur); };
S.on = true; S.pause = v => { S.paused = !!v; if(v)S.modelStatus(null); }; S.draw = draw; S.debug = {scene, cam, W, get attire() { return attire; }, get me() { return me; }, get mob() { return mob; }, C, SHOT, shot, R, post, portraitPass}; addEventListener('resize', requestSize); size(); requestAnimationFrame(loop);
}
}
