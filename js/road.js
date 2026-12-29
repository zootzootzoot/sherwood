// The expedition: leave an inn, carry what you find, bring it back or lose it. Runs inside G.advance on the page and on the server.
//
// While a character is out, c.bag and c.gold are what they carry (the haul and the supplies they packed) and c.trip.home holds
// what is safe at the inn, so every other rule that gives or takes items works unchanged. Coming home merges the two again.
//
// c.at     place index of the inn they are staying at (or set out from)
// c.trip   {at, to, path, phase, end, from, since, base, home:{gold, bag}, sup, warm, wild, find, prize, hunted, kills, start}
//          phase: walk | work | camp | fight. While hunted, `hunted` = {until, foe}. Seconds everywhere.
// c.duty   standing orders, kept between trips: {goal, foe, pace, hours, again, place}
// c.life   {on, sec, began, end}: the one life. c.grave: what lies where they fell. c.safe, c.hearth: seconds when they end.
// c.rivals enemies who remember this character. c.spoils: gear they may choose from. c.last: the report of the last trip.
{
const G = globalThis.WI, R = Math.random, {clamp, pick, rnd, ri} = G.util, H = 3600;
const K = G.ROAD = {
  safePace:7, wildPace:3, // yards a second on a road at home, and picking a way through contested land
  warm:.05, warmMax:.4, supplies:10 * H, dry:.6, hearth:8 * H, protect:H, warn:600, rest:20,
  haul:.25, deep:.75, deepAt:4500, // contested land pays a quarter more at once, up to double this far (yards) from an inn
  ambush:.07, hot:2.4, hunting:2.2, // enemy players met an hour, when somebody has reported you, and when you go looking
  find:.14, findNear:.9, findSec:2 * H, findSecNear:900, findPay:3.2, findPayNear:.45, prize:.16, prizePay:6,
  lifeEvery:4 * H, lifeMax:20, breaks:1 / 3, graveFor:24 * H, bounty:.3, level:[3, 4],
  flee:{careful:[.34, .9], steady:[.22, .75], push:[.1, .4]}, yield:{careful:.9, steady:1, push:1.12},
  slots:[0, 30e4, 250e4], passage:[90, 28], // seconds before a flight or ship leaves, and yards a second
};
const POSN = 'he ne sh ba ch wr ha wa le fe fi1 fi2 tr1 tr2 mh oh rg'.split(' ');

// ---------- the map ----------
const L = G.PLACE = G.PLACES.map(([z, n, x, y, k, f, lv, m, w, d], i) => ({i, z, n, x, y, k, f, lv:lv || 0, m:m.map(j => G.MOB[j]), w, d, to:[]}));
for (const [a, b, yd] of G.ROADS) { L[a].to.push([b, yd]); L[b].to.push([a, yd]); }
for (const p of L) { p.ids = new Set(p.m.map(m => m[0])); if (p.m.length) { p.lo = Math.min(...p.m.map(m => m[3])); p.hi = Math.max(...p.m.map(m => m[4])); } }
const inZone = {}; for (const p of L) (inZone[p.z] = inZone[p.z] || []).push(p);
G.placesIn = z => inZone[z] || [];
G.isInn = p => p.k === 'inn' || p.k === 'ah' || p.k === 'city';
G.welcome = (c, p) => G.isInn(p) && (p.f === 'B' || p.f === c.f);
G.homeLand = z => { const Z = G.ZONE[z]; return !!Z && Z.f !== 'B' && Z.hi <= 20; }; // one side's own starting lands: no enemy players, no one life
const mineLand = (c, z) => G.homeLand(z) && (G.ZONE[z].f === c.f || G.ZONE[z].f === 'S');
G.risky = (c, z) => !mineLand(c, z);
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const depthMemo = {A:[], H:[]};
// Yards by road from the nearest inn that would take you in
for (const f of ['A', 'H']) { const D = L.map(p => G.isInn(p) && (p.f === 'B' || p.f === f) ? 0 : 1e9); for (let ch = 1; ch;) { ch = 0; for (const p of L) for (const [b, yd] of p.to) if (D[p.i] + yd < D[b] - 1e-6) { D[b] = D[p.i] + yd; ch = 1; } } depthMemo[f] = D; }
G.depth = (c, p) => depthMemo[c.f][p.i];
G.road = {judge:null, findFoe:() => null, depth:G.depth};
const speed = c => 1 + G.cur(c).speed / 100;
const walkSec = (c, a, b, yd) => yd / ((mineLand(c, a.z) && mineLand(c, b.z) ? K.safePace : K.wildPace) * speed(c));
const flySec = (a, b) => K.passage[0] + (G.CONT[a.z] === G.CONT[b.z] ? far(a, b) / K.passage[1] : 480);
// Cheapest way from one place to another: on foot, and between friendly inns by flight or ship
const trees = new Map();
const tree = (c, from, walkOnly) => { // cheapest times from one place to all others, kept because orders ask again and again
  const key = `${c.f}${from}${walkOnly ? 'w' : 'f'}${Math.round(speed(c) * 20)}`; let t = trees.get(key); if (t) return t;
  const T = new Array(L.length).fill(1e12), P = [], done = new Uint8Array(L.length), inns = walkOnly ? [] : L.filter(p => G.welcome(c, p)); T[from] = 0;
  for (;;) {
    let u = -1; for (let i = 0; i < L.length; i++) if (!done[i] && T[i] < 1e12 && (u < 0 || T[i] < T[u])) u = i;
    if (u < 0) break; done[u] = 1; const p = L[u];
    for (const [b, yd] of p.to) { const t = T[u] + walkSec(c, p, L[b], yd); if (t < T[b]) { T[b] = t; P[b] = [u, 'walk']; } }
    if (G.welcome(c, p)) for (const q of inns) if (q.i !== u) { const t = T[u] + flySec(p, q); if (t < T[q.i]) { T[q.i] = t; P[q.i] = [u, 'fly']; } }
  }
  if (trees.size > 1500) trees.clear(); trees.set(key, t = {T, P}); return t;
};
const route = G.road.route = (c, from, to, walkOnly) => {
  const {T, P} = tree(c, from, walkOnly); if (T[to] >= 1e12) return null;
  const legs = []; for (let i = to; i !== from; i = P[i][0]) legs.unshift({to:i, by:P[i][1], sec:T[i] - T[P[i][0]]}); return {sec:T[to], legs};
};
const nearestInn = G.road.nearestInn = (c, from) => { const {T} = tree(c, from, 1); let b = -1; for (const p of L) if (G.welcome(c, p) && T[p.i] < 1e12 && (b < 0 || T[p.i] < T[b])) b = p.i; return b < 0 ? null : {...route(c, from, b, 1), i:b}; };

// ---------- what a place is worth ----------
G.road.pay = (c, p) => G.risky(c, p.z) ? 1 + K.haul + K.deep * Math.min(1, G.depth(c, p) / K.deepAt) : 1;
G.road.hourly = l => 1.6 * (90 * (2 + l * 1.6 + l * l * .1) + 5 * (40 + 3.2 * l ** 1.9)); // copper a character of this level earns in an ordinary hour
G.road.lifePct = c => c.life && c.life.on ? Math.min(K.lifeMax, Math.floor(c.life.sec / K.lifeEvery)) : 0;
const T0 = c => c.trip, dry = c => c.trip.sup <= 0;
G.road.warmth = c => c.trip ? Math.min(K.warmMax, c.trip.warm / H * K.warm) : 0;
const duty = c => c.duty = Object.assign({goal:'quests', foe:'even', pace:'steady', hours:8, again:1, place:null}, c.duty);
G.road.mult = (c, p = L[c.trip.at]) => G.road.pay(c, p) * (1 + G.road.warmth(c)) * (dry(c) ? K.dry : 1) * (1 + G.road.lifePct(c) / 100) * K.yield[duty(c).pace] * (G.war.held === c.f && G.war.last === p.z ? 1.1 : 1);
// Enemy players met in an hour here, given what is known about you and what you have been told to do
G.road.threat = (c, p) => !G.risky(c, p.z) || c.safe > c.t ? 0 : duty(c).foe === 'hunt' ? K.hunting : K.ambush * (.6 + .8 * Math.min(1, G.depth(c, p) / K.deepAt)) * (c.trip && c.trip.heat > c.t ? K.hot : 1);

// Which place in the zone has the creatures the next quest asks for
const placeFor = (z, s, c) => {
  const w = G.placesIn(z).filter(p => p.k === 'wild'); if (!w.length) return null;
  if (s && s.aim) { let b = null; for (const p of w) { const k = s.aim.filter(m => p.ids.has(m[0])).length; if (k && (!b || k > b[0])) b = [k, p]; } if (b) return b[1]; }
  const l = s ? s.lvl : c.lvl; return w.reduce((a, p) => Math.abs(p.lv - l) < Math.abs(a.lv - l) ? p : a);
};
G.road.questPlace = (c, z) => { const q = G.nextQuest(c, G.ZONE[z]); return q ? {q, p:placeFor(z, q.s, c)} : null; };
const nodesAt = (c, p, k) => { const s = c.prof[k]; return s && p.lv ? G.NODES.filter(n => n.p === k && n.s <= s.s && n.lv <= p.lv + 5).pop() : null; };
G.road.nodeAt = nodesAt;
// Where the standing orders want this character to be
G.road.aim = c => {
  const o = duty(c); if (o.place != null && o.goal !== 'quests') return L[o.place];
  if (o.goal !== 'quests') return c.trip ? L[c.trip.at].k === 'wild' ? L[c.trip.at] : null : null;
  let z = G.ZONE[c.qzone]; if (!z || !G.nextQuest(c, z) || c.lvl > z.hi + 2) z = G.bestZone(c); if (!z) return null; c.qzone = z.n;
  const s = G.nextQuest(c, z); return placeFor(z.n, s && s.s, c);
};

// ---------- leaving and coming home ----------
const merge = (into, bag) => { for (const id in bag) into[id] = (into[id] || 0) + bag[id]; };
const say = (c, m, k, g, id) => G.log(c, m, k, g, id);
G.road.first = c => { // the inn a new character starts from
  const z = G.bestZone(c).n, w = G.placesIn(z).filter(p => p.k === 'wild').sort((a, b) => a.lo - b.lo)[0]; const inn = L.filter(p => p.k !== 'city' && G.welcome(c, p) && G.CONT[p.z] === G.CONT[z]).sort((a, b) => far(a, w) - far(b, w))[0];
  c.at = inn.i; c.qzone = z; c.life = {on:1, sec:0, began:0}; duty(c); return inn;
};
const PACK = /^(food|potion|elixir|flask|bandage|fire|camp)$/;
G.road.packable = (c, id) => { const it = G.item(id); return !!(it && it.cons && PACK.test(it.cons.kind)); };
// pack: {id:n} of consumables. Without one, the character takes what their settings use.
G.road.start = (c, {to, pack, orders} = {}) => {
  if (c.trip) return 'You are already out.'; if (c.fly) return 'You are still travelling.'; if (c.grief > c.t) return 'You are being patched up.';
  if (orders) { const e = G.road.order(c, orders); if (e) return e; }
  if (to != null && !L[to]) return 'There is no such place.';
  if (to != null) { duty(c).place = to; if (duty(c).goal === 'quests' && L[to].k !== 'wild') duty(c).place = to; }
  const bag = {}, home = {gold:c.gold, bag:c.bag};
  if (pack) { for (const id in pack) { const n = pack[id]; if (!Object.hasOwn(c.bag, id) || !(n > 0) || !Number.isInteger(n) || c.bag[id] < n) return 'You do not have that to pack.'; if (!G.road.packable(c, id)) return 'Only food, drink, potions and camp supplies can be packed.'; } Object.assign(bag, pack); c.packed = {...pack}; }
  else for (const [id, n] of Object.entries(c.packed || {[c.set.food]:4, [c.set.elixir]:4, [c.set.potion]:5})) { const k = Math.min(n, c.bag[id] || 0); if (id && k > 0) bag[id] = k; }
  for (const id in bag) { c.bag[id] -= bag[id]; if (!c.bag[id]) delete c.bag[id]; }
  c.trip = {at:c.at, to:null, phase:'camp', end:c.t, from:c.t, since:c.t, base:c.at, home, sup:K.supplies, warm:0, wild:0, find:null, prize:null, hunted:null, heat:0, kills:0, start:{...bag}, go:to == null ? null : to};
  c.gold = 0; c.bag = bag; c.fly = null; G.setAct(c, {t:'road'}); return '';
};
// Only the active quest at this exact stop can be changed. A fight already
// under way pays its normal XP and drops even if we call the leader now.
G.road.contract = c => {
  if (c.act?.t !== 'road' || c.trip?.phase !== 'work' || c.duty?.goal !== 'quests') return null;
  const p = L[c.trip.at], here = G.road.questPlace(c, p.z);
  if (here?.p !== p || !here.q.s.leader) return null;
  const {q} = here, z = G.ZONE[p.z], progress = G.huntProgress(c, z, q);
  const fighting = c.ph?.k === 'fight' && c.F && !c.F.over;
  const remaining = Math.max(0, q.s.need - progress - (fighting ? 1 : 0));
  const skip = progress < 2 ? 0 : remaining;
  const paired = G.huntPairs(c,z,q), canPair = remaining >= 2;
  const meat = Object.keys(c.bag).find(id => G.MATS[id]?.g === 'meat' && G.loose(c, id) > 0) || null;
  const challenge = G.huntTrial(c,z,q), m = challenge === 'fighting' ? c.F.m : null;
  // The encounter clock advances at discrete swings. Include the time
  // already spent waiting for the next swing in the visible countdown.
  const windup = m?.strikeAt && !m.struck && !m.braced ? Math.max(0,m.strikeAt - c.F.t - (c.carry || 0)) : 0;
  return {q, z, progress, meat, skip, canPair, paired, fee:5*(q.i+1), challenge, windup, braced:!!m?.braced};
};
const bountyOrder = (c, o) => {
  if (Object.keys(o).length !== 3 || !Object.hasOwn(o, 'zone') || !Object.hasOwn(o, 'choice') ||
      ![0, 1, 'auto', 'bait', 'challenge', 'brace', 'pairs', 'single'].includes(o.choice)) return 'That hunt order is not valid.';
  const h = G.road.contract(c);
  if (!h || o.bounty !== h.q.i || o.zone !== h.z.n) return 'That hunt is no longer active.';
  if (o.choice === 'pairs' || o.choice === 'single') {
    const enable = o.choice === 'pairs';
    if (!h.canPair || h.paired === enable) return 'That hunting order is no longer available.';
    if (enable) c.trip.pairs = {zone:h.z.n, index:h.q.i};
    else delete c.trip.pairs;
    say(c, enable ? 'Pair preference saved until ' + h.q.s.leader + ' arrives.' : 'Hunting one at a time again.', 'quest');
  } else if (o.choice === 'brace') {
    if (!h.windup) return 'There is no incoming strike to block.';
    c.F.m.braced = true;
  } else if (o.choice === 'challenge') {
    if (h.challenge !== 'open') return 'You can only challenge once, before the leader arrives.';
    if (c.gold < h.fee) return 'You need more copper in your pack.';
    c.gold -= h.fee;
    (c.trials ||= {})[h.z.n] = {index:h.q.i};
    say(c, 'Double bounty on ' + h.q.s.leader + '. Entry cost', 'quest', h.fee);
  } else if (o.choice === 'bait') {
    if (!h.skip) return 'You cannot lure the leader now.';
    if (!h.meat || !G.take(c, h.meat, 1)) return 'You need one piece of raw meat in your pack.';
    c.qz = h.z.n;
    c.qk = h.q.s.need;
    delete c.trip.pairs;
    say(c, 'You use ' + h.meat + ' to lure ' + h.q.s.leader + '.', 'quest');
  } else if (o.choice === 'auto') delete c.reward;
  else c.reward = {zone:h.z.n, index:h.q.i, pick:o.choice};
  return '';
};
G.road.patrol=c=>{
  if(c.act?.t!=='road'||c.trip?.phase!=='work'||c.duty?.goal!=='quests')return null;
  const z=G.ZONE[L[c.trip.at].z],q=G.nextQuest(c,z);
  if(!q||q.s.leader)return null;
  const offer=G.patrolOffer(c,z,q.i);
  return offer&&{...offer,z,q};
};
G.road.order = (c, o) => {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return 'Those orders are not valid.';
  if(Object.hasOwn(o,'commission')){
    const h=G.road.patrol(c);
    if(!h||o.zone!==h.z.n||o.commission!==h.index||![0,1,null].includes(o.pick)||Object.keys(o).length!==3)
      return 'This commission is no longer available.';
    if(o.pick===null)delete c.commission;
    else c.commission={zone:h.z.n,index:h.index,pick:o.pick};
    return '';
  }
  if (Object.hasOwn(o, 'bounty')) return bountyOrder(c, o);
  const d = duty(c), ok = {
    relic:v => v === null || (typeof v === 'string' && Object.hasOwn(G.RELICS,v) && c.relics?.[v] > 0),
    quarry:v => v === null || Number.isSafeInteger(v),
    returnOn:v => ['', 'upgrade', 'rare', 'relic', 'cloth10', 'cloth25', 'meat10', 'meat25'].includes(v),
    goal:v => ['quests', 'hunt', 'Mining', 'Herbalism', 'Fishing'].includes(v), foe:v => ['hunt', 'fight', 'even', 'avoid'].includes(v), pace:v => typeof v === 'string' && Object.hasOwn(K.flee, v), hours:v => Number.isInteger(v) && v >= 1 && v <= 12, again:v => v === 0 || v === 1, place:v => v === null || (Number.isInteger(v) && !!L[v])};
  for (const k in o) if (!Object.hasOwn(ok, k) || !ok[k](o[k])) return 'Those orders are not valid.';
  if (/Mining|Herbalism|Fishing/.test(o.goal) && !c.prof[o.goal]) return `You have not learned ${o.goal}.`;
  if (Object.hasOwn(o,'relic') && (c.trip || c.fly)) return 'Change relics at an inn.';
  const place = Object.hasOwn(o, 'place') ? o.place : d.place;
  if (o.quarry != null && ((o.goal || d.goal) !== 'hunt' || !G.road.prey(c, L[place]).some(m => m[0] === o.quarry))) return 'That creature cannot be hunted here.';
  if (o.goal || place !== d.place) d.quarry = null;
  Object.assign(d, o); if (c.trip && o.goal === 'quests') c.trip.go = null; return '';
};
// Walk to a place. Passing an inn on the way banks the haul there.
G.road.go = (c, i) => {
  const t = c.trip, p = L[i]; if (!p) return 'There is no such place.'; if (!t) return G.road.start(c, {to:i}); if (t.phase === 'fight') return 'Not in the middle of a fight.';
  if (c.act && c.act.t === 'inst') G.setAct(c, {t:'road'});
  if (i === t.at && t.phase !== 'walk') { t.go = i; t.home1 = 0; t.stay = 0; t.phase = p.k === 'wild' ? 'work' : 'camp'; return ''; }
  const r = route(c, t.at, i, 1); if (!r) return `There is no way to ${p.n} on foot from here.`;
  t.go = i; t.home1 = 0; if (p.k === 'wild') duty(c).place = i; if (r.legs.length) leg(c, r.legs[0]); else if (t.to !== i) { const back = c.t - t.from; t.to = i; t.from = c.t; t.end = c.t + back; } return '';
};
const leg = (c, l) => { const t = c.trip; if (t.phase === 'walk' && t.to === l.to) return; const back = t.phase === 'walk' ? c.t - t.from : 0; t.phase = 'walk'; t.to = l.to; t.from = c.t; t.end = c.t + l.sec + back; G.forfeitTrial(c); c.ph = c.F = null; }; // turning round costs the way already walked
G.road.bank = (c, how) => {
  const t = c.trip; if (!t) return 'You are already at an inn.'; if (t.phase === 'fight') return 'Not in the middle of a fight.';
  if (how === 'hearth') {
    if (c.hearth > c.t) return 'Your hearthstone is still recharging.'; if (t.prize) return `${t.prize.n} is too big for a hearthstone. It has to be carried home.`; if (t.hunted && t.hunted.until - c.t < 60) return 'They are too close. The hearthstone takes too long.';
    c.hearth = c.t + K.hearth; arrive(c, t.base, 'hearth'); return '';
  }
  const n = nearestInn(c, t.at); if (!n) return 'There is no way home on foot. Use your hearthstone.'; if (!n.legs.length) { arrive(c, n.i, 'walk'); return ''; }
  t.home1 = 1; t.go = n.i; if (c.act && c.act.t === 'inst') G.setAct(c, {t:'road'}); leg(c, n.legs[0]); return '';
};
G.road.worth = bag => Object.entries(bag).reduce((a, [id, n]) => { const it = G.item(id); return a + (it ? it.v * n : 0); }, 0);
G.road.haul = c => { const t = c.trip; if (!t) return null; const items = {}; for (const id in c.bag) { const n = c.bag[id] - (t.start[id] || 0); if (n > 0) items[id] = n; } return {gold:c.gold, items, worth:c.gold + G.road.worth(items)}; };
const arrive = (c, i, how) => { // safe inside an inn: everything carried is now really yours
  const t = c.trip, h = G.road.haul(c), wild = t.wild, was = G.road.lifePct(c);
  if (t.prize) { const v = Math.round(t.prize.v); c.gold += v; h.gold += v; h.worth += v; honor(c, 60 + c.lvl * 3); say(c, `You carried ${t.prize.n} home. A collector pays`, 'good', v); }
  G.forfeitTrial(c);
  merge(t.home.bag, c.bag); c.bag = t.home.bag; c.gold += t.home.gold; c.trip = null; c.at = i; c.ph = c.F = c.E = c.run = c.pt = null; c.only = null;
  if (c.life && c.life.on) c.life.sec += wild; const now = G.road.lifePct(c);
  for (const k of t.relics || []) {
    const ranks = c.relics ||= {};
    ranks[k] = Math.min(3,(ranks[k] || 0) + 1);
    if (!c.duty.relic) c.duty.relic = k;
    say(c, G.RELICS[k].n + ' reached rank ' + ranks[k] + '.', 'ding');
  }
  c.last = {relics:t.relics, finds:t.finds, t:c.t, at:i, how, sec:c.t - t.since, wild, gold:h.gold, items:h.items, worth:h.worth, kills:t.kills, xp:t.xp || 0, won:t.won || 0, life:now > was ? now : 0}; c.st.trips = (c.st.trips || 0) + 1; if (h.worth > (c.st.best || 0)) c.st.best = Math.round(h.worth);
  c.st.banked = (c.st.banked || 0) + Math.round(h.worth);
  c.losses = 0; say(c, `Safe at ${L[i].n}. You banked a haul worth`, 'good', Math.round(h.worth)); if (now > was) say(c, `Your one life now adds ${now}% to everything you bring home.`, 'good');
  G.setAct(c, duty(c).again ? {t:'road'} : null); c.wake = c.t + K.rest;
  G.road.resume(c);
};
const honor = (c, h) => { h = Math.round(h * (1 + (c.perks['For Great Honor'] || 0) * .02)); c.honor += h; G.legacy && G.legacy(c); return h; };

// ---------- enemy players ----------
const FOES = {A:['Aldwyn','Mirelle','Brannoc','Tinkwell','Corvane','Sylreth','Hollis','Wrenna','Edric','Fizzwidget','Maelis','Dorrin'], H:['Vexmoor','Grokka','Zanji','Morthis','Karuk','Shaleena','Rottgut','Tazdin','Urgra','Hexley','Muln','Skarn']};
G.road.makeFoe = c => { // a simulated player of the other side, wearing real gear you could take
  const f = c.f === 'A' ? 'H' : 'A', race = pick(Object.keys(G.RACES).filter(r => G.RACES[r].f === f)), cls = pick(G.RACES[race].c.split(' ')), lvl = clamp(c.lvl + ri(-2, 2), 1, 60);
  const o = G.newChar(pick(FOES[f]), '', race, cls); o.lvl = lvl; o.spec = ri(0, G.SPECS[cls].length - 1); G.autoTalents(o); o.t = 0;
  for (const slot of ['ch', 'le', 'fe', 'ha', 'wa', 'wr', 'ba', 'he', 'sh', 'ne', 'fi', 'mh', 'mh']) { const g = G.randomGear(Math.max(3, lvl + ri(-3, 3)), R() < .12 ? 3 : R() < .7 ? 2 : 1, cls, G.weights(o), lvl), u = G.upgrade(o, g); if (u && G.item(g).req <= lvl) { o.bag[g] = 1; if (u.pct > 0) G.equip(o, g, u.p); } }
  const r = G.rate(o);
  return {n:o.name, race, cls, spec:o.spec, lvl, f, eq:o.eq, rate:{dps:r.dps, hps:r.hps, ehp:r.ehp, hp:r.hp}, one:R() < .3 ? 1 : 0, gold:0, bag:{}, sim:1};
};
const hoard = c => { // what a simulated enemy has gathered: an hour or several of ordinary work
  const v = G.road.hourly(c.lvl) * rnd(.6, 3.5), b = {}; const p = L[c.trip.at], n = Object.keys(G.PROFS).filter(k => G.PROFS[k] === 'gather').map(k => G.NODES.filter(x => x.p === k && x.lv <= Math.max(5, p.lv || c.lvl)).pop()).filter(Boolean); if (n.length) for (const y of pick(n).y.slice(0, 2)) b[y.n] = ri(3, 14); return {gold:Math.round(v * .6), bag:b};
};
G.road.power = r => Math.max(r.dps, (r.hps || 0) * .35);
// Chance to win from gear, level and what is in the pack. Used when nobody plays the fight, and to show the odds before it.
const stocked = c => { let k = 1; for (const id in c.bag) { const o = G.CONS[id]; if (o && o.kind === 'potion' && o.t !== 'mp') { k += .16; break; } } return k; };
G.road.odds = (c, foe) => { const a = G.myRate(c), s = G.cur(c), hp = c.hp == null ? 1 : clamp(c.hp / s.hp, .1, 1), mine = G.road.power(a) * a.ehp * (.35 + .65 * hp) * stocked(c), his = G.road.power(foe.rate) * foe.rate.ehp, r = Math.pow(mine / Math.max(1, his), .75) * Math.pow(1.12, c.lvl - foe.lvl); return clamp(r / (1 + r), .06, .94); };
const roll = c => {
  const t = c.trip, back = (c.rivals || []).filter(r => Math.abs(r.lvl - c.lvl) <= 4); let foe = G.road.findFoe(c);
  if (!foe && back.length && R() < .45) { foe = pick(back); foe.back = 1; }
  if (!foe) { foe = G.road.makeFoe(c); Object.assign(foe, hoard(c)); }
  G.road.engage(c, foe, c.t + (duty(c).foe === 'hunt' ? 45 : K.warn));
};
G.road.engage = (c, foe, until) => {
  const t = c.trip; if (!t) return false; t.hunted = {until, foe, seen:c.t, prey:duty(c).foe === 'hunt' ? 1 : 0}; t.heat = c.t + 2 * H; const w = G.road.odds(c, foe), o = duty(c), who = `${foe.n}, a level ${foe.lvl} ${G.RACES[foe.race].n.replace(/ \(.*/, '')} ${G.CLASSES[foe.cls].n}`;
  say(c, t.hunted.prey ? `You pick up the trail of ${who}.` : foe.back ? `${foe.n} is back, and following you.` : `Scouts report ${who} on your trail.`, 'pvp');
  if (!t.hunted.prey && (o.foe === 'avoid' || (o.foe === 'even' && w < .42)) && t.phase !== 'fight') { const n = nearestInn(c, t.at); if (n && n.sec < until - c.t && !(c.act && c.act.t === 'inst')) { say(c, `Your orders are to run. You make for ${L[n.i].n}.`, 'warn'); G.road.bank(c, 'walk'); } }
  return true;
};
G.road.spec = (c, foe = c.trip.hunted.foe) => { // everything the fight needs to know
  const t = c.trip, h = t.hunted || {until:c.t, prey:duty(c).foe === 'hunt'}, r = G.myRate(c), s = G.cur(c), side = (o, rate, x) => ({id:o.id || '', name:o.name || o.n, race:o.race, body:o.body, appearance:G.look(o), cls:o.cls, spec:o.spec || 0, lvl:o.lvl, hp:rate.hp, maxHp:rate.hp, rate, gear:o.eq || {}, bag:{}, ...x});
  return {seed:Math.floor(h.until * 7 + c.id.charCodeAt(0) * 131) >>> 0, skill:G.fights && G.fights.skill ? G.fights.skill(c.st.pk || 0, c.lvl) : 'away', kind:h.prey ? 'hunt' : 'ambush', first:h.prey ? 'me' : 'foe', place:L[t.at].n, look:G.ZONE[L[t.at].z].look, hour:new Date(c.t * 1000).getHours(),
    me:side(c, {dps:r.dps, hps:r.hps, ehp:r.ehp, hp:r.hp}, {hp:c.hp == null ? s.hp : c.hp, res:c.mp, maxRes:s.mana, player:true, rotation:c.plan || null, bag:Object.fromEntries(Object.entries(c.bag).filter(([id]) => G.road.packable(c, id)))}), foe:side(foe, foe.rate, {player:!!foe.id, rotation:foe.plan || null})};
};
// Decides a fight nobody is playing. Replaced by the combat engine through G.fights.
G.road.auto = c => {
  const t = c.trip, h = t.hunted, o = duty(c), w = G.road.odds(c, h.foe), p = c.bag && Object.keys(c.bag).find(id => { const x = G.CONS[id]; return x && x.kind === 'potion' && x.t !== 'mp'; });
  const shy = !h.prey && (o.foe === 'avoid' || (o.foe === 'even' && w < .42)); if (shy && R() < .4 + Math.min(.2, G.cur(c).speed / 300)) return {result:'away', slip:1};
  if (G.fights && G.fights.auto) { const r = G.fights.auto(G.road.spec(c)); if (r) return {result:r.win ? 'win' : r.how === 'fled' ? 'away' : r.how === 'dropped' ? 'dropped' : 'dead', hp:r.hp, used:r.used}; }
  if (p) G.take(c, p, 1);
  if (R() < w) return {result:'win', hp:Math.round(G.cur(c).hp * rnd(.12, .7))}; return {result:shy && R() < .5 ? 'dropped' : 'dead'};
};
const meet = c => {
  const t = c.trip; t.phase = 'fight'; t.from = c.t; c.ph = c.F = null; if (c.act && c.act.t === 'inst') G.setAct(c, {t:'road'});
  if (G.road.judge && G.road.judge(c) !== false) return; G.road.settle(c, G.road.auto(c));
};
// Ends the fight that `hunted` led to. result: win | dead | dropped (left the haul and got away) | away
G.road.settle = (c, {result, by, hp, used}) => {
  const t = c.trip; if (!t || !t.hunted) return null; const foe = by || t.hunted.foe, w = G.road.odds(c, foe); t.hunted = null; t.phase = L[t.at].k === 'wild' ? 'work' : 'camp'; c.ph = null; if (t.to != null && t.end > c.t) t.phase = 'walk'; else t.to = null;
  if (used) for (const id in used) G.take(c, id, Math.min(used[id], c.bag[id] || 0));
  if (hp != null) c.hp = Math.max(1, hp); let out = null;
  if (result === 'win') {
    const h = honor(c, (70 + c.lvl * 2.2) * (1 + (1 - w))); c.st.pk = (c.st.pk || 0) + 1; t.won = (t.won || 0) + 1; t.warm += H; say(c, `You killed ${foe.n}. +${h} Honor`, 'pvp');
    if (foe.sim) { const drop = G.road.fallen(foe); G.road.spoils(c, drop); if (foe.back) c.rivals = c.rivals.filter(r => r !== foe && r.n !== foe.n); }
    c.safe = Math.max(c.safe || 0, duty(c).foe === 'hunt' ? 0 : c.t + 1200);
  } else if (result === 'away') say(c, `You lost ${foe.n} among the trees.`, 'warn');
  else if (result === 'dropped') { const h = G.road.haul(c); out = {gold:c.gold, bag:c.bag, worn:[], pick:[]}; c.gold = 0; c.bag = {}; t.start = {}; delete t.finds; delete t.relics; t.warm = 0; t.find = t.prize = null; c.safe = c.t + K.protect; if (foe.sim) remember(c, foe, out); say(c, `You dropped your bag to escape ${foe.n}. Lost`, 'bad', Math.round(h.worth)); }
  else { out = G.road.fall(c, {by:foe}); if (foe.sim) { const g = out.pick.length ? [out.pick.sort((a, b) => G.item(b).il * 9 + G.item(b).q * 40 - G.item(a).il * 9 - G.item(a).q * 40)[0]] : []; for (const id of g) G.road.takeWorn(c, id); out.worn.push(...g); out.pick = []; if (g.length) say(c, `${foe.n} took`, 'bad', 0, g[0]); remember(c, foe, out); } }
  return out;
};
const remember = (c, foe, drop) => { const b = {...foe.bag}; merge(b, drop.bag); for (const id of drop.worn) b[id] = (b[id] || 0) + 1; c.rivals = [{...foe, back:0, gold:(foe.gold || 0) + drop.gold, bag:b, wins:(foe.wins || 0) + 1, t:c.t}, ...(c.rivals || []).filter(r => r.n !== foe.n)].slice(0, 5); };
// What a beaten simulated enemy leaves, in the shape fall() returns
G.road.fallen = foe => { const worn = Object.values(foe.eq); return foe.one ? {gold:foe.gold, bag:foe.bag, worn:worn.filter(() => R() > K.breaks), pick:[], one:1, n:foe.n} : {gold:foe.gold, bag:foe.bag, worn:[], pick:worn.sort(() => R() - .5).slice(0, 3), n:foe.n}; };
// The winner's side. Gear on `pick` waits in c.spoils until one piece is chosen.
G.road.spoils = (c, d) => {
  c.gold += d.gold; for (const id in d.bag) G.give(c, id, d.bag[id], 1); for (const id of d.worn) G.give(c, id, 1, 1); if (c.ses) for (const id of d.worn) c.ses.loot[id] = (c.ses.loot[id] || 0) + 1;
  const bonus = Math.round(G.road.hourly(c.lvl) * K.bounty); c.gold += bonus; say(c, `You took what ${d.n || 'they'} carried${d.one ? ' and everything they wore. It was their one life' : ''}.`, 'good', d.gold + bonus);
  for (const id of d.worn) say(c, 'You took', 'loot', 0, id); if (d.pick.length) c.spoils = {n:d.n, ids:d.pick, t:c.t};
};
G.road.choose = (c, id) => { const s = c.spoils; if (!s || !s.ids.includes(id)) return 'That is no longer there.'; c.spoils = null; G.give(c, id, 1, 1); say(c, `You took ${s.n ? s.n + "'s" : 'their'}`, 'loot', 0, id); return ''; };
G.road.takeWorn = (c, id) => { const p = POSN.find(p => c.eq[p] === id); if (!p) return false; delete c.eq[p]; delete c.ench[p]; c._d = 1; return true; };

// ---------- dying ----------
// Applies a defeat and returns what is dropped: {gold, bag, worn, pick, one}. The first death ever, on the one life, costs everything
// worn too, and a third of it breaks. Later ones offer the winner three pieces to pick one from. The soulbound item is never touched.
G.road.fall = (c, {by, mob} = {}) => {
  const t = c.trip, one = !!(c.life && c.life.on && (c.life.began || G.risky(c, L[t.at].z))), h = G.road.haul(c), name = by ? by.n : mob ? mob.n : 'the road', drop = {gold:c.gold, bag:c.bag, worn:[], pick:[], one, n:G.road.nameOf(c)};
  let soul = c.soul && drop.bag[c.soul] ? 1 : 0; if (soul) { drop.bag = {...drop.bag}; if (!--drop.bag[c.soul]) delete drop.bag[c.soul]; }
  const open = POSN.filter(p => c.eq[p] && c.eq[p] !== c.soul), broke = [];
  if (one) { for (const p of open) { const id = c.eq[p]; delete c.eq[p]; delete c.ench[p]; if (R() < K.breaks) broke.push(id); else drop.worn.push(id); } c.life = {on:0, sec:c.life.sec, end:{by:name, foe:by ? 1 : 0, at:t.at, t:c.t, lvl:c.lvl}}; }
  else if (by) drop.pick = open.map(p => c.eq[p]).filter(id => G.item(id).q >= 1).sort(() => R() - .5).slice(0, 3);
  c.st.deaths++; c.last = {t:c.t, at:t.at, how:'death', by:name, foe:by ? 1 : 0, one, sec:c.t - t.since, wild:t.wild, gold:h.gold, items:h.items, worth:h.worth, worn:[...drop.worn], broke, kills:t.kills, xp:t.xp || 0};
  c.bag = t.home.bag; c.gold = t.home.gold; if (soul) c.bag[c.soul] = (c.bag[c.soul] || 0) + 1; c.at = t.base; c.trip = null; c.ph = c.F = c.E = c.run = c.pt = null; c.only = null; c.safe = c.t + K.protect; c.grief = c.t + 120; c._d = 1; c.hp = c.mp = null; c.buff = {};
  say(c, one ? `${name} ended your one life at ${L[t.at].n}. You wake at ${L[c.at].n} with nothing but your memories.` : `${name} killed you at ${L[t.at].n}. Your haul is gone.`, 'bad', Math.round(h.worth)); G.road.kit(c); G.setAct(c, duty(c).again ? {t:'road'} : null); return drop;
};
G.road.nameOf = c => `${c.name} ${c.sur || ''}`.trim();
// Loaned gear for bare slots, so nobody is stuck: plain, worthless and a few levels behind
G.road.kit = c => {
  const L0 = Math.max(3, c.lvl - 6), wt = /shield|1h/.test(G.spec(c).auto) ? ['s', 'm', 'a', 'd'] : ['S', 'A', 'M', 'T', 's', 'm', 'a', 'd'], arm = [...'pmlc'].find(a => G.usable(c.cls, c.lvl, {arm:a}));
  if (!c.eq.mh) for (const w of wt) { const id = `g/${w}/-/${L0}/0/0`, it = G.item(id); if (it && G.usable(c.cls, c.lvl, it)) { c.eq.mh = id; break; } }
  for (const s of ['ch', 'le', 'fe']) if (!c.eq[s]) c.eq[s] = `g/${s}/${arm}/${L0}/0/0`;
  if (!c.eq.rg && /hunter|mage|priest|warlock/.test(c.cls)) c.eq.rg = `g/${c.cls === 'hunter' ? 'ra' : 'wa2'}/-/${L0}/0/0`; c._d = 1;
};
// A creature won. In your own starting lands nothing is lost. Elsewhere the haul stays with the body until you come back for it.
// Two losses to creatures in a row, and the character stops trying the same thing: they leave the lost bag, and work somewhere easier until they get home alive.
const beaten = c => (c.losses || 0) >= 2;
const easier = c => { const l = Math.max(1, c.lvl - 2 * Math.min(5, c.losses)), from = c.trip ? c.trip.at : c.at; let b = null; for (const p of L) if (p.k === 'wild' && p.lv <= l && p.lv >= l - 12) { const r = route(c, from, p.i, !!c.trip); if (r && (!b || r.sec < b[0])) b = [r.sec, p]; } return b && b[1]; };
G.road.slain = (c, m) => {
  const t = c.trip; c.losses = (c.losses || 0) + 1; if (!G.risky(c, L[t.at].z)) return false; const at = t.at, d = G.road.fall(c, {mob:m}); G.setAct(c, c.act);
  c.grave = {at, by:m.n, type:m.type, lvl:m.lvl + 1, gold:d.gold, bag:d.bag, worn:d.worn, one:d.one ? 1 : 0, t:c.t, until:c.t + K.graveFor}; return true;
};
const reclaim = c => { const g = c.grave; c.grave = null; c.gold += g.gold; for (const id in g.bag) G.give(c, id, g.bag[id], 1); for (const id of g.worn) { G.give(c, id, 1, 1); const u = G.upgrade(c, id); if (u && u.can && u.pct > 1) G.equip(c, id, u.p); } say(c, `You killed ${g.by} and got back everything you lost.`, 'good', g.gold); };
G.road.breakOff = (c, F) => { const [at, ch] = K.flee[duty(c).pace]; if (F.ran || F.hp <= 0 || F.hp > F.s.hp * at || F.m.hp < F.m.max * .18) return false; F.ran = 1; return R() < ch; };

// ---------- the clock ----------
const step = (c, dt) => { // everything that runs while out, whatever else is happening
  const t = c.trip, p = L[t.at], risky = G.risky(c, p.z); t.sup = Math.max(0, t.sup - dt); if (t.phase !== 'camp') t.warm += dt; if (risky && t.phase !== 'camp') { t.wild += dt; if (c.life && c.life.on && !c.life.began) { c.life.began = c.t; say(c, 'You are in contested land now. From here your one life counts.', 'warn'); } }
};
// The innkeeper offers one ride into a starter zone. No repeat fast travel,
// contested shortcuts or free trips to high-level hunting grounds.
G.road.firstRide = (c,p) => !c.st.ride && !c.st.kills && !c.st.trips && c.lvl===1 &&
  p?.k==='wild' && p.lo<=3 && p.z===c.qzone && !G.risky(c,p.z);
const decide = c => { // where to go next, following orders. Returns true if it set something in motion.
  const t = c.trip, o = duty(c), here = L[t.at]; if (t.hunted && (t.hunted.prey || t.home1)) return false; // on somebody's trail, nothing else matters
  const n = c.t - t.since > (o.hours * H) * .6 ? nearestInn(c, t.at) : null;
  if (!t.home1 && (c.t - t.since + (n ? n.sec : 0) >= o.hours * H || (G.used(c) >= G.slots(c) && !t.find))) { say(c, G.used(c) >= G.slots(c) ? 'Your bags are full. You head home.' : 'Your orders were to be home by now.', 'camp'); if (G.road.bank(c, 'walk')) { t.phase = 'work'; o.hours = Math.min(12, o.hours + 1); return false; } return true; }
  if (t.home1 || t.find) return false;
  const g = c.grave; if (g && g.until < c.t) c.grave = null;
  const goal = t.go != null ? L[t.go] : c.grave && o.again && !beaten(c) ? L[c.grave.at] : (beaten(c) && easier(c)) || G.road.aim(c); if (!goal) return false; if (goal.i === t.at) return false;
  const r = route(c, t.at, goal.i, t.at !== t.base || !G.isInn(here)); if (!r || !r.legs.length) { t.go = null; return false; }
  if (t.at === t.base && G.road.firstRide(c,goal)) {
    c.st.ride = 1;
    t.go = goal.i;
    leg(c,{to:goal.i,sec:5});
    say(c,'The innkeeper gives you a lift to ' + goal.n + '.', 'camp');
    return true;
  }
  const l = r.legs[0]; if (l.by === 'fly') { arrive(c, t.at, 'walk'); fly(c, l.to); return true; } leg(c, l); return true;
};
const fly = (c, to) => { const s = flySec(L[c.at], L[to]); c.fly = {from:c.at, to, t0:c.t, end:c.t + s}; G.setAct(c, {t:'road'}); say(c, `You leave ${L[c.at].n} for ${L[to].n}.`, 'quest'); };
G.road.fly = (c, to) => { const p = L[to]; if (c.trip) return 'Get back to an inn first.'; if (!p || !G.welcome(c, p)) return 'They would not let you in there.'; if (to === c.at) return 'You are already there.'; fly(c, to); return ''; };
G.road.flySec = (c, to) => flySec(L[c.at], L[to]);

G.road.departAt = c => Math.max(c.wake || 0, c.grief || 0, c.job ? c.job.t0 + c.job.T * c.job.n : 0);
G.sim.RUN.road = (c, a, max) => {
  const o = duty(c);
  if (c.fly) { const left = c.fly.end - c.t; if (left > max) return max; c.at = c.fly.to; c.fly = null; c.wake = c.t + Math.max(0, left) + K.rest; return Math.max(.01, left); }
  if (!c.trip) { // at an inn with orders to keep going
    if (!o.again) { G.setAct(c, null); return 0; }
    G.road.resume(c);
    const w = G.road.departAt(c) - c.t; if (w > 0) { G.addRest(c, Math.min(w, max)); return Math.min(w, max); }
    // Complete a queued batch before packing. An alt's commission belongs
    // to the account workshop and still needs explicit collection.
    if (c.job?.by === c.id) G.road.jobTick(c, c.t, c);
    if (c.grave && c.grave.until < c.t) c.grave = null;
    const goal = beaten(c) ? easier(c) || G.road.aim(c) : c.grave ? L[c.grave.at] : o.goal !== 'quests' && o.place != null ? L[o.place] : G.road.aim(c); if (!goal) { G.setAct(c, null); return 0; }
    const r = route(c, c.at, goal.i); if (!r) { G.setAct(c, null); return 0; } if (r.legs.length && r.legs[0].by === 'fly') { fly(c, r.legs[0].to); return 0.01; }
    const e = G.road.start(c); if (e) { G.setAct(c, null); return 0; } return 0.01;
  }
  const t = c.trip; if (t.phase === 'fight') { if (c.t + max - t.from > 600 && !G.road.judge) G.road.settle(c, G.road.auto(c)); return max; } // someone else is deciding this fight; nothing else moves
  let lim = max; if (t.hunted) lim = Math.min(lim, Math.max(0, t.hunted.until - c.t)); if (t.hunted && lim <= 0) { meet(c); return 0; }
  // Enemy players, checked in small steps so a long absence meets as many as a short one
  if (!t.hunted && (t.next == null || t.next <= c.t)) { if (t.next != null && R() < 1 - Math.exp(-G.road.threat(c, L[t.phase === 'walk' && t.to != null ? t.to : t.at]) * 60 / H)) { roll(c); if (!c.trip) return 0; } t.next = c.t + 60; if (t.hunted) return 0; }
  lim = Math.min(lim, t.next > c.t ? t.next - c.t : 60);
  if (t.phase === 'camp') { if (t.stay && !t.hunted) { G.sim.recover(c, lim); return lim; } if (decide(c)) return .01; if (!c.trip) return 0; t.phase = L[t.at].k === 'wild' ? 'work' : 'camp'; if (t.phase === 'camp') { G.sim.recover(c, lim); step(c, lim); if (t.go === t.at || !o.again) return lim; if (G.isInn(L[t.at]) && G.welcome(c, L[t.at])) { arrive(c, t.at, 'walk'); return .01; } return lim; } return .01; }
  if (t.phase === 'walk') {
    const left = t.end - c.t; G.sim.recover(c, Math.min(lim, Math.max(0, left))); if (left > lim) { step(c, lim); return lim; }
    step(c, Math.max(0, left)); t.at = t.to; t.to = null; t.from = c.t; const p = L[t.at], u = Math.max(.01, left);
    if (G.welcome(c, p) && (t.at !== t.base || t.home1 || t.go === t.at)) { c.t += u; arrive(c, t.at, 'walk'); c.t -= u; return u; }
    if (t.go === t.at) { if (p.k === 'wild' && o.goal === 'quests') t.go = t.at; t.phase = p.k === 'wild' ? 'work' : 'camp'; if (p.k === 'door') t.stay = 1; }
    else { t.phase = 'camp'; if (t.go != null || t.home1) { const r = route(c, t.at, t.go, 1); if (r && r.legs.length) { c.t += u; leg(c, r.legs[0]); c.t -= u; } } }
    return u;
  }
  // ---------- work: fight or gather here ----------
  const p = L[t.at]; if (p.k !== 'wild') { t.phase = 'camp'; return .01; }
  const calm = !c.ph || c.ph.k !== 'fight'; if (calm && (t.look == null || t.look <= c.t)) { t.look = c.t + 30; if (o.goal === 'quests' && t.go === t.at && !t.pin) { const w = G.road.aim(c); if (w && w.i !== t.at && G.nextQuest(c, G.ZONE[w.z])) t.go = null; } if (decide(c)) return .01; if (!c.trip) return 0; }
  const g0 = c.gold, b0 = {...c.bag}, x0 = c.ses ? c.ses.xp : 0, k0 = c.st.kills, node = /Mining|Herbalism|Fishing/.test(o.goal) ? nodesAt(c, p, o.goal) : null; let used;
  if (c.grave && c.grave.at === t.at && calm) { const m = G.newMob(c.grave.by, c.grave.type, Math.max(1, c.grave.lvl)); c.ph = {k:'fight'}; c.F = G.startFight(G.cur(c), m, c); c.F.now0 = c.t; c.F.live = G.live; c.F.grave = 1; }
  const target = o.goal === 'hunt' && o.place === p.i && o.quarry != null && p.m.find(m => !m[5] && m[0] === o.quarry);
  c.only = target ? [target] : o.goal === 'quests' && G.nextQuest(c, G.ZONE[p.z]) && (G.road.questPlace(c, p.z) || {}).p === p ? null : local(c, p);
  if (node && (!c.F || c.F.over || c.ph.k !== 'fight')) { if (!c.ph || c.ph.k !== 'gather') { const T = 22 / (1 + G.cur(c).speed / 250); c.ph = {k:'gather', end:c.t + T, tot:T, n:node.n}; } const left = c.ph.end - c.t; if (left > lim) { step(c, lim); return lim; } used = Math.max(.01, left); c.t += used; c.ph = null; const y = G.sim.nodeYield(c, node); if (c.ses) c.ses.kills++; if (G.live) c.got = y; if (R() < .12) c.ph = {k:'travel', end:c.t + 1, tot:1}; c.t -= used; }
  else {
    used = G.sim.RUN.zone(c, {t:'zone', z:p.z}, lim);
    if (target && calm && c.F && !c.F.over && !c.F.grave) c.F.tracking = true;
  }
  if (!c.trip) return used; step(c, used);
  if (c.F && c.F.grave && c.F.over === 'win') {
    if (c._drop) c._drop.recovered = true; c.F.grave = 0; c.t += used; reclaim(c); c.t -= used; }
  if (c.st.kills > k0 || node) { // better pay for deeper land and longer stays
    t.kills += c.st.kills - k0; t.xp = (t.xp || 0) + (c.ses ? c.ses.xp - x0 : 0); const m = G.road.mult(c, p) - 1;
    if (c.gold > g0) c.gold = Math.max(g0, Math.round(g0 + (c.gold - g0) * (1 + m)));
    for (const id in c.bag) { const it = G.item(id), d = c.bag[id] - (b0[id] || 0); if (d > 0 && it.mat) { const x = d * m, k = Math.floor(Math.abs(x)) + (R() < Math.abs(x) % 1 ? 1 : 0); if (x > 0) c.bag[id] += k; else c.bag[id] = Math.max(b0[id] || 0, c.bag[id] - k) || (delete c.bag[id], 0); } }
    for (const id in c.bag) if (!(c.bag[id] > 0)) delete c.bag[id];
    if (c.st.kills > k0 && m > 0 && R() < .022 * m) G.loot(c, G.randomGear(Math.max(4, c.lvl + ri(0, 4)), R() < .05 ? 3 : 2));
    if (c._drop) for (const r of c._drop.rows) {
      if (G.item(r.id).mat) r.n = (c.bag[r.id] || 0) - (b0[r.id] || 0);
    }
    const extra = G.road.lifePct(c); if (extra && c.ses) G.addXP(c, (c.ses.xp - x0) * extra / 100);
  }
  if (c._drop) {
    G.finishDrop(c);
    const d = c.drops.log.at(-1), goal = G.road.goal(c);
    if (goal && goal.done && !t.home1 && !t.hunted && !G.road.bank(c, 'walk')) {
      d.home = goal.label;
      say(c, 'Heading home with ' + goal.label + '.', 'good');
      return used;
    }
  }
  // Something worth staying for
  const near = !G.risky(c, p.z); if (t.find) { if (t.find.at !== t.at) { say(c, `You left ${t.find.n} behind.`, 'warn'); t.find = null; } else if (c.t + used >= t.find.end) { const f = t.find; t.find = null; const v = Math.round(f.v); if (f.big) { t.prize = {n:f.n, v:v * K.prizePay / K.findPay}; say(c, `You have ${f.n}. It is too heavy for a hearthstone, and everyone on the road can see it.`, 'ding'); t.heat = c.t + 12 * H; } else { c.gold += v; if (R() < (near ? .35 : .8)) G.loot(c, G.randomGear(c.lvl + ri(2, 5), R() < (near ? .1 : .35) ? 3 : 2, c.cls, G.weights(c), c.lvl), 'Inside you find'); say(c, `It paid off: ${f.n}.`, 'good', v); } } }
  else if (!t.home1 && !t.prize && R() < 1 - Math.exp(-(near ? K.findNear : K.find) * used / H)) { const big = !near && R() < K.prize, sec = near ? K.findSecNear : K.findSec; t.find = {n:pick(G.FINDS[big ? 'big' : p.m.some(m => m[2] === 'Beast') && R() < .4 ? 'beast' : G.ZONE[p.z].look] || G.FINDS.any), at:t.at, t0:c.t, end:c.t + sec, big:big ? 1 : 0, v:G.road.hourly(c.lvl) * (near ? K.findPayNear : K.findPay) * rnd(.8, 1.25)}; say(c, `You found ${t.find.n}. Stay here ${near ? 'fifteen minutes' : 'two more hours'} and it is yours.`, 'find'); }
  return used;
};
G.road.prey = (c, p) => p?.k === 'wild' ? p.m.filter(m => !m[5] && m[3] <= c.lvl + 2) : [];
G.road.goal = c => {
  const rule = c.duty?.returnOn;
  if (!rule || !c.trip) return null;
  if (rule === 'relic') return {label:'a relic', done:!!c.trip.relics?.length};
  if (rule === 'upgrade' || rule === 'rare') {
    const done = c.trip.finds?.some(d => d.rows.some(r => !r.lost && ['Kept','Equipped'].includes(r.outcome) && (rule === 'upgrade' ? r.up : G.item(r.id).q >= 3)));
    return {label:rule === 'upgrade' ? 'a gear upgrade' : 'rare or better gear', done};
  }
  const kind = rule.slice(0,-2), need = +rule.slice(-2);
  const count = Object.entries(G.road.haul(c).items).reduce((sum,[id,n]) => sum + (G.item(id)?.g === kind ? n : 0),0);
  return {label:need + ' ' + kind, count, need, done:count >= need};
};
const local = (c, p) => { const a = p.m.filter(m => !m[5] && m[3] <= c.lvl + 2 && m[4] >= c.lvl - 7); return a.length ? a : [p.m.reduce((x, m) => Math.abs(m[3] - c.lvl) < Math.abs(x[3] - c.lvl) ? m : x)]; };
G.FINDS = {any:['a half-buried strongbox', 'an abandoned camp, still warm', 'a dead courier with a treasure map'], beast:['fresh tracks of something very large', 'a lair full of old bones and older rings', 'the trail of a white stag'], forest:['a bandit cache under the roots', 'a hollow oak with a lock on it'], snow:['a sled frozen into the drift', 'a cave behind the ice'], night:['a moonwell nobody has drained yet', 'a sealed barrow'], plains:['a tinker’s wagon on its side', 'a burial mound with a draught coming out'], desert:['a wreck with its hold unopened', 'a well with something shining in it'], gloom:['an unopened crypt', 'a locked chapel'], jungle:['a sealed temple vault', 'the wreck of a smuggler’s ship'], swamp:['a sunken cart', 'a witch’s hut, door ajar'], fire:['a forge still burning', 'a dwarf’s safe, only slightly melted'], hyjal:['a seed pod the size of a cart', 'a shrine nobody robbed yet'], autumn:['a cider cellar with a false wall', 'an old war chest'], sky:['a nest woven out of silver wire', 'a lift shaft that still works'],
  big:['a dragon’s skull', 'half a siege engine', 'a bronze idol as tall as you', 'a king’s stone coffin']};
// Enter a dungeon from its door. Its loot is part of the haul; a wipe costs time but not the one life, because your group gets you up.
G.road.enter = (c, n, loop, friends = []) => { const d = G.INST[n], t = c.trip; if (!d) return 'There is no such dungeon.'; if (!t || t.phase === 'walk' || !L[t.at].d.includes(n)) return `Travel to the entrance first.`; if (t.phase === 'fight') return 'Not in the middle of a fight.'; const e = G.canEnter(c, d); if (e) return e + '.'; t.stay = 1; t.phase = 'camp'; G.setAct(c, {t:'inst', n, loop:!!loop && !d.raid, friends}); return ''; };
G.road.doorOf = n => L.find(p => p.d.includes(n));
{ const inst = G.sim.RUN.inst; G.sim.RUN.inst = (c, a, max) => { const u = inst(c, a, max); if (c.trip) { step(c, u); c.trip.wild -= G.risky(c, L[c.trip.at].z) && c.trip.phase !== 'camp' ? u : 0; } return u; }; }
G.road.camp = c => { const t = c.trip; if (!t) return 'You are at an inn.'; if (t.phase === 'fight') return 'Not in the middle of a fight.'; if (t.phase === 'walk') return 'You are on the move.'; G.forfeitTrial(c); t.stay = t.stay ? 0 : 1; t.phase = t.stay ? 'camp' : L[t.at].k === 'wild' ? 'work' : 'camp'; c.ph = c.F = null; return ''; };
G.road.away = c => { if (c.trip && c.trip.phase !== 'fight') { arrive(c, c.trip.base, 'orders'); } G.setAct(c, null); }; // the twelve hours are up: they see themselves home

// ---------- the weekly war ----------
// One contested region a week. `front` runs from -100 (the Horde holds it) to 100 (the Alliance). Results move it, less the further it has gone.
const REGIONS = ['Stranglethorn Vale', 'Hillsbrad Foothills', 'Ashenvale', 'Arathi Highlands', 'Duskwood', 'Desolace', 'Tanaris', 'Feralas', 'The Hinterlands', 'Dustwallow Marsh'];
G.war = {week:-1, region:'', front:0, given:{A:0, H:0}, last:'', held:''};
G.road.warTick = t => {
  const W = G.war, w = G.week(t * 1000), r = REGIONS[((w % REGIONS.length) + REGIONS.length) % REGIONS.length]; if (W.week === w) { const d = Math.floor((t - W.at) / H); if (d > 0) { for (let i = 0; i < Math.min(d, 200); i++) W.front = clamp(W.front + rnd(-1.6, 1.6) - W.front * .012, -100, 100); W.at += d * H; W.dirty = 1; } return W; }
  if (W.week >= 0) { W.last = W.region; W.held = W.front > 0 ? 'A' : 'H'; } Object.assign(W, {week:w, region:r, front:rnd(-6, 6), given:{A:0, H:0}, at:t, dirty:1}); return W;
};
G.road.push = (c, amount) => { const W = G.road.warTick(c.t), s = c.f === 'A' ? 1 : -1, ahead = Math.max(0, W.front * s) / 100; W.front = clamp(W.front + s * amount * (1 - .7 * ahead), -100, 100); W.given[c.f] += amount; W.dirty = 1; };
// Hand spare things to the garrison at an inn: Honor and ground instead of gold. Twice as good in the region being fought over.
G.road.giveHonor = (c, id) => { const it = G.item(id); return (it.slot ? 3 + it.il * [.2, .35, .9, 2.2, 6][it.q] : it.v / Math.max(40, G.road.hourly(c.lvl)) * 420) * (L[c.at].z === G.war.region ? 2 : 1); };
G.road.deliver = (c, list) => {
  if (c.trip) return 'Bring it to an inn first.'; let h = 0; const ids = Object.keys(list); if (!ids.length) return 'Choose something to give.';
  for (const id of ids) { const n = list[id]; if (!Number.isInteger(n) || n < 1 || G.loose(c, id) < n) return 'You do not have that to give.'; }
  for (const id of ids) { h += G.road.giveHonor(c, id) * list[id]; G.take(c, id, list[id]); } h = honor(c, Math.max(1, h)); G.road.push(c, h / 90); c.st.given = (c.st.given || 0) + h; say(c, `The quartermaster takes it all. +${h} Honor`, 'pvp'); return '';
};

// ---------- the workshop: crafting through every character parked in a city ----------
// job = {r, n, done, t0, T, by}: lives on the crafter, uses up the maker's materials when it starts and pays out while the crafter stays in town.
G.hasAH = p => p.k === 'city' || p.k === 'ah';
G.road.parked = c => !c.trip && !c.fly && G.isInn(L[c.at]);
G.road.workers = A => A.chars.filter(c => G.road.parked(c) && G.hasAH(L[c.at]));
G.road.makeable = (c, w, r) => { const s = w.prof[r.p]; if (!s || s.s < r.sk || (r.favor && !w.done['rec:' + r.n])) return 0; let n = 9999; for (const x of r.re) { const m = G.MATS[x.n]; n = Math.min(n, Math.floor(G.count(c, x.n) / x.c) + (m && m.buy ? Math.floor(c.gold / (m.buy * x.c)) : 0)); } return n; };
G.road.job = (c, w, ri0, n) => {
  const r = G.RECIPES[ri0]; if (!r || !Number.isInteger(n) || n < 1) return 'That recipe is not valid.'; if (!G.road.parked(c)) return 'Reach an inn first.'; if (w !== c && !(G.road.parked(w) && G.hasAH(L[w.at]))) return `${w.name} has to be in a city with an auction house.`; if (w.job && w.job.n > w.job.done) return `${w.name} is already busy.`;
  n = Math.min(n, G.road.makeable(c, w, r), 200); if (n < 1) return 'You are missing materials.'; if (w.job) G.road.jobTick(w, c.t, c);
  for (const x of r.re) { const need = x.c * n, have = Math.min(G.count(c, x.n), need); if (have) G.take(c, x.n, have); if (have < need) c.gold -= Math.round(G.MATS[x.n].buy * (need - have)); }
  w.job = {r:ri0, n, done:0, t0:c.t, T:G.craftTime(w, r) * 3, by:c.id}; return '';
};
// Pays out finished pieces to `to` (whoever is at the inn collecting). Returns how many.
G.road.jobTick = (w, t, to) => {
  const j = w.job; if (!j) return 0; const r = G.RECIPES[j.r], can = t >= j.t0 + j.n * j.T ? j.n : Math.floor((t - j.t0) / j.T), k = can - j.done; if (k <= 0) return 0; j.done = can;
  if (r.gear) for (let i = 0; i < k; i++) G.give(to, r.n, 1, 1); else G.give(to, r.n, r.q * k, 1); for (let i = 0; i < k; i++) G.skillUp(w, r.p, r.sk); say(to, `${w === to ? 'You' : w.name} finished ${k > 1 ? k + ' ' : ''}${r.n}.`, 'good'); if (j.done >= j.n) w.job = null; return k;
};
G.road.collect = (A, c, t = c.t) => { let k = 0; if (!G.road.parked(c)) return 0; for (const w of A.chars) if (w.job && (w === c || G.road.parked(w))) k += G.road.jobTick(w, t, c); return k; };
{ const s = G.road.start; G.road.start = (c, o) => { if (c.job && c.job.n > c.job.done) return s(c, o) || (c.job.left = c.t, ''); return s(c, o); }; }
// Work stops while its crafter is on the road and picks up when they are back in town
G.road.resume = c => { if (c.job?.left != null && G.road.parked(c)) { c.job.t0 += c.t - c.job.left; delete c.job.left; } };

// Post between your own characters: both have to be at an inn
G.road.mail = (from, to, {bag = {}, gold = 0}) => {
  if (from === to) return 'Choose another character.'; for (const c of [from, to]) if (!G.road.parked(c)) return `${c.name} has to be at an inn.`; if (!Number.isInteger(gold) || gold < 0 || from.gold < gold) return 'Not enough gold.';
  for (const id in bag) if (!(bag[id] > 0) || G.loose(from, id) < bag[id]) return 'You do not have that to send.'; from.gold -= gold; to.gold += gold; for (const id in bag) { G.take(from, id, bag[id]); G.give(to, id, bag[id], 1); } return '';
};
G.road.slots = A => Math.min(3, 1 + (A.slots || 0));
G.road.buySlot = (A, c) => { const k = G.road.slots(A), cost = K.slots[k]; if (!cost) return 'You already have every character slot.'; if (!G.road.parked(c)) return 'Reach an inn first.'; if (c.gold < cost) return 'You do not have enough gold.'; c.gold -= cost; A.slots = k; return ''; };
}
