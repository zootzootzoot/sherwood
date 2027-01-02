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
  warm:.05, warmMax:.4, supplies:10 * H, dry:.6, hearth:8 * H, protect:H, rest:20,
  haul:.25, deep:.75, deepAt:4500, // contested land pays a quarter more at once, up to double this far (yards) from an inn
  ambush:.07, hot:2.4, hunting:2.2, // enemy players met an hour, when somebody has reported you, and when you go looking
  find:.14, findNear:.9, findSec:2 * H, findSecNear:900, findPay:3.2, findPayNear:.45, prize:.16, prizePay:6,
  lifeEvery:4 * H, lifeMax:20, breaks:1 / 3, graveFor:24 * H, bounty:.3, level:[3, 4],
  // Danger in the open world (docs/open-world-danger.md). Shares: .06 is 6%.
  pulls:{careful:[.03, .001], steady:[.06, .004], push:[.09, .007]}, // a pull turns out to be two creatures, or three
  calm:{careful:.85, steady:.75, push:.65}, flee:{careful:.42, steady:.38, push:.32}, fleeTwo:{careful:.6, steady:.47, push:.42}, // health below which the plan rests, and runs. From three or more it runs at once
  crowd:[.5, 1, 1.6], // how much likelier on quiet ground, on ordinary ground, in camps and caves
  joinPull:.006, joinSec:.0006, joinFrom:6, noise:.012, runner:.08, cue:2, maxFoes:5, // something wanders in; a creature runs for help; seconds of warning
  escape:.75, fleeSec:25, dazed:.75, into:.22, prowl:[600, 240], // running works, takes, costs, and can end in something else's arms; seconds between creatures that find you walking, at home and in contested land
  stalk:60, stalkMin:.5, streak:10, carry:[0, 3 * H, 6 * H], // an enemy player waits this long, never opens below this health; how long a relic is carried before each rank
  yield:{careful:.9, steady:1, push:1.12},
  slots:[0, 30e4, 250e4], passage:[90, 28], // seconds before a flight or ship leaves, and yards a second
};
const POSN = 'he ne sh ba ch wr ha wa le fe fi1 fi2 tr1 tr2 mh oh rg'.split(' ');

// ---------- the map ----------
const L = G.PLACE = G.PLACES.map(([z, n, x, y, k, f, lv, m, w, d, busy], i) => ({busy, i, z, n, x, y, k, f, lv:lv || 0, m:m.map(j => G.MOB[j]), w, d, to:[]}));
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
G.road = {judge:null, findFoe:c => G.road.stranger(c), depth:G.depth};
const speed = c => 1 + G.cur(c).speed / 100;
const walkSec = (c, a, b, yd) => yd / ((mineLand(c, a.z) && mineLand(c, b.z) ? K.safePace : K.wildPace) * speed(c));
// Flight masters serve nearby friendly inns. Bridge disconnected clusters
// on land, and connect continents only at authored ports and towers.
const networks=new Map(),journeys=new Map();
function network(c){
  if(networks.has(c.f))return networks.get(c.f);
  const nodes=L.filter(p=>G.welcome(c,p)),edges=new Map(nodes.map(p=>[p.i,[]]));
  function link(a,b,kind='flight'){
    if(!edges.has(a)||!edges.has(b)||edges.get(a).some(e=>e.to===b))return;
    const sec=kind==='flight'?Math.ceil(6+far(L[a],L[b])/K.passage[1]):kind==='boat'?100:80;
    edges.get(a).push({from:a,to:b,kind,sec});
    edges.get(b).push({from:b,to:a,kind,sec});
  }
  for(const world of new Set(nodes.map(p=>G.CONT[p.z]))){
    const towns=nodes.filter(p=>G.CONT[p.z]===world);
    for(const a of towns)for(const b of towns.filter(p=>p!==a).sort((u,v)=>far(a,u)-far(a,v)).slice(0,2))link(a.i,b.i);
    const open=new Set(towns),seen=[towns[0]];open.delete(towns[0]);
    while(open.size){
      let x,y,d=Infinity;
      for(const a of seen)for(const b of open)if(far(a,b)<d){d=far(a,b);x=a;y=b;}
      link(x.i,y.i);seen.push(y);open.delete(y);
    }
  }
  link(0,7);link(7,108);link(29,36);link(29,76);link(42,125);link(0,164);link(65,16);
  link(108,65,'boat');link(108,16,'boat');link(164,77,'boat');
  link(42,29,'zeppelin');link(23,0,'boat');link(23,29,'zeppelin');
  // The capital towers are faction restricted. Both factions can book
  // the airship between Fusepowder Port and Gearsand.
  link(176,223,'zeppelin');
  networks.set(c.f,edges);return edges;
}
G.road.passage=(c,to,from=c.at)=>{
  const graph=network(c);
  if(!graph.has(from)||!graph.has(to)||from===to)return null;
  const key=c.f+'/'+from;
  if(!journeys.has(key)){
    const open=new Set(graph.keys()),found=new Map([[from,{sec:0,legs:[]}]]);
    while(open.size){
      let u,best=Infinity;
      for(const id of open)if(found.get(id)?.sec<best){best=found.get(id).sec;u=id;}
      if(u==null)break;
      open.delete(u);
      for(const e of graph.get(u))if(best+e.sec<(found.get(e.to)?.sec??Infinity))
        found.set(e.to,{sec:best+e.sec,legs:[...found.get(u).legs,e]});
    }
    journeys.set(key,found);
  }
  return journeys.get(key).get(to)||null;
};
// Cheapest way from one place to another: on foot, and between friendly inns by flight or ship
const trees = new Map();
const tree = (c, from, walkOnly) => { // cheapest times from one place to all others, kept because orders ask again and again
  const key = `${c.f}${from}${walkOnly ? 'w' : 'f'}${Math.round(speed(c) * 20)}`; let t = trees.get(key); if (t) return t;
  const T = new Array(L.length).fill(1e12), P = [], done = new Uint8Array(L.length), inns = walkOnly ? null : network(c); T[from] = 0;
  for (;;) {
    let u = -1; for (let i = 0; i < L.length; i++) if (!done[i] && T[i] < 1e12 && (u < 0 || T[i] < T[u])) u = i;
    if (u < 0) break; done[u] = 1; const p = L[u];
    for (const [b, yd] of p.to) { const t = T[u] + walkSec(c, p, L[b], yd); if (t < T[b]) { T[b] = t; P[b] = [u, 'walk']; } }
    for(const e of inns?.get(u)||[])if(T[u]+e.sec<T[e.to]){T[e.to]=T[u]+e.sec;P[e.to]=[u,'fly'];}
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
G.road.mult = (c, p = L[c.trip.at]) => G.road.pay(c, p) * (1 + G.road.warmth(c)) * (dry(c) ? K.dry : 1) * (1 + G.road.lifePct(c) / 100) * K.yield[c.trip?.party?.chapter==='company'?'steady':duty(c).pace] * (G.war.held === c.f && G.war.last === p.z ? 1.1 : 1);
// Enemy players met in an hour here, given what is known about you and what you have been told to do
G.road.threat = (c, p) => !G.risky(c, p.z) || c.safe > c.t ? 0 : duty(c).foe === 'hunt' ? K.hunting : K.ambush * (.6 + .8 * Math.min(1, G.depth(c, p) / K.deepAt)) * (c.trip && c.trip.heat > c.t ? K.hot : 1);

// Which place in the zone has the creatures the next quest asks for
const placeFor = (z, s, c) => {
  const w = G.placesIn(z).filter(p => p.k === 'wild'); if (!w.length) return null;
  if (s && s.aim) { let b = null; for (const p of w) { const k = s.aim.filter(m => p.ids.has(m[0])).length; if (k && (!b || k > b[0])) b = [k, p]; } if (b) return b[1]; }
  const l = s ? s.lvl : c.lvl; return w.reduce((a, p) => Math.abs(p.lv - l) < Math.abs(a.lv - l) ? p : a);
};
G.road.questPlace = (c, z) => { const q = G.nextQuest(c, G.ZONE[z]); return q ? {q, p:placeFor(z, q.s, c)} : null; };
const nodesAt = (c, p, k) => { const s = c.prof[k]; return s && !G.toolNeeded(c,k) && p.lv ? G.NODES.filter(n => n.p === k && n.s <= s.s && n.lv <= p.lv + 5).pop() : null; };
G.road.nodeAt = nodesAt;
G.road.isGather = goal => goal === 'Mining' || goal === 'Herbalism' || goal === 'Fishing';
// Stable local coordinates in yards. A field has multiple approaches, not
// a sequence of stops. Each tier has its own deposits in the same terrain.
const fields = new Map();
G.road.respawn = 30;
G.road.gatherSeconds = 22;
G.road.field = (place,resource) => {
  const key = place + '/' + resource;
  if (!fields.has(key)) {
    let seed = place*7919 + G.NODES.findIndex(n => n.n === resource)*104729;
    const jitter = () => ((seed = (Math.imul(1664525,seed)+1013904223)>>>0) % 13)-6;
    const sites = Array.from({length:24}, (_,i) => ({
      x:(i%6)*34-85+jitter(), y:Math.floor(i/6)*32-48+jitter()
    }));
    // Fish from the end of the Gemwater pier, using the same shared slot.
    if(place===2&&resource==='n_4027')sites[14]={x:-17/.9144,y:34/.9144};
    // Cache the walkable positions only when a field is actually viewed.
    let exposed;
    fields.set(key,{key,survey:sites,get sites(){
      return exposed??=(G.terrain?.deposits(place,sites)??sites);
    }});
  }
  return fields.get(key);
};
G.road.gatherPosition = c => {
  const t = c.trip, g = t?.gather;
  if (!g || g.place !== t.at || g.goal !== c.duty?.goal || t.phase === 'walk') return null;
  const {sites} = G.road.field(g.place,g.resource), a = sites[g.index];
  if (g.next == null) return a;
  const b = sites[g.next], f = g.progress || 0;
  return {x:a.x+(b.x-a.x)*f, y:a.y+(b.y-a.y)*f};
};
const localDeposits = G.road.localDeposits = {
  occupied(c,key,at) {
    const used = c.depleted ||= {};
    for (const k in used) if (used[k] <= at) delete used[k];
    return Object.fromEntries(Object.entries(used).filter(([k])=>k.startsWith(key+'/')).map(([k,v])=>[k.slice(key.length+1),v]));
  },
  start(c,key,i,at) { return !(c.depleted?.[key+'/'+i] > at); },
  finish(c,key,i,at) {
    if (!this.start(c,key,i,at)) return false;
    (c.depleted ||= {})[key+'/'+i] = at + G.road.respawn;
    return true;
  }
};
// Route scoring is deterministic across a reload and independent of loot RNG.
// Favour short legs, fresh ground and a personal heading. On a missed node
// break away from the crowded patch rather than trailing the last harvester.
const travelTime = (cycle,yards) => cycle/5 * Math.max(1,yards/45);
const chooseSite = (g,sites,blocked,missed,at,cycle) => {
  const a = sites[g.index];
  let best = null, low = Infinity;
  for (let i=0; i<sites.length; i++) {
    if (i === g.index) continue;
    const dx = sites[i].x-a.x, dy = sites[i].y-a.y, distance = Math.hypot(dx,dy);
    if (blocked[i] > at + travelTime(cycle,distance)) continue;
    const turn = Math.cos(Math.atan2(dy,dx)-g.heading);
    const recent = g.history.includes(i) ? 55 : 0;
    const preference = g.pin == null ? 0 : Math.hypot(sites[i].x-sites[g.pin].x,sites[i].y-sites[g.pin].y)*4;
    const cost = (missed ? Math.abs(distance-80) : distance) + recent + preference - turn*14;
    if (cost < low) { best=i; low=cost; }
  }
  return best;
};
const gatherStep = (c,node,lim) => {
  const t = c.trip, {key,survey:sites} = G.road.field(t.at,node.n);
  const store = G.road.deposits || localDeposits;
  const cycle = G.road.gatherSeconds / (1 + G.cur(c).speed / 250);
  let g = t.gather;
  if (!g || g.place !== t.at || g.resource !== node.n) {
    const seed = [...c.id].reduce((v,ch) => (v*31+ch.charCodeAt(0))>>>0,t.at);
    g = t.gather = {place:t.at,goal:node.p,resource:node.n,index:seed%sites.length,heading:(seed%360)*Math.PI/180,history:[]};
    if (c.ph?.k === 'scout' || c.ph?.k === 'gather') c.ph = null;
  }
  const leave = (at,missed) => {
    if (missed) t.skipped = (t.skipped || 0)+1;
    const blocked = store.occupied(c,key,at);
    g.unavailable = Object.keys(blocked).map(Number); // Last survey only. No worker identities or future timer.
    const i = chooseSite(g,sites,blocked,missed,at,cycle);
    if (i == null) {
      // No wasted laps through a stripped field. Check again shortly, with
      // normal danger, orders and recall still running.
      const tot = Math.max(.1,Math.min(10,Math.min(...Object.values(blocked))-at));
      c.ph = {k:'scout',waiting:true,tot,end:at+tot};
      return;
    }
    const a = sites[g.index], b = sites[i];
    g.next = i;
    g.progress = 0;
    g.heading = Math.atan2(b.y-a.y,b.x-a.x) + 1.9;
    delete g.pin;
    const yards = Math.hypot(b.x-a.x,b.y-a.y);
    g.travel = travelTime(cycle,yards);
    c.ph = {k:'scout',tot:g.travel,end:at+g.travel};
  };
  const begin = (at,tot) => {
    if (!store.start(c,key,g.index,at,at+tot)) return leave(at,true);
    c.ph = {k:'gather',end:at+tot,tot,n:node.n};
  };
  if (g.next != null && c.ph?.k !== 'scout') {
    c.ph = {k:'scout',tot:g.travel,end:c.t+g.travel*(1-g.progress)};
  }
  if (c.ph?.k !== 'scout' && c.ph?.k !== 'gather') begin(c.t,cycle);
  const ph = c.ph, u = Math.min(lim, Math.max(.001,ph.end-c.t));
  if (ph.k === 'scout') {
    if (!ph.waiting && !g.alerted && roadDanger(c,u)) { g.alerted=true; return 0; }
    if (t.cue?.mob) { ph.end += lim; return lim; }
    G.sim.recover(c,u);
    if (!ph.waiting) g.progress = clamp(1-(ph.end-c.t-u)/ph.tot,0,1);
    if (ph.end <= c.t+u) {
      if (ph.waiting) leave(c.t+u,false);
      else {
        g.index = g.next;
        delete g.next; delete g.progress; delete g.alerted;
        begin(c.t+u,cycle*4/5);
      }
    }
    return u;
  }
  if (ph.end > c.t+u) return u;
  const at = c.t+u;
  const won = store.finish(c,key,g.index,at);
  if (won) {
    c.t += u;
    const y = G.sim.nodeYield(c,node);
    if (c.ses) c.ses.kills++;
    if (G.live) c.got = y;
    c.t -= u;
    t.harvested = (t.harvested || 0)+1;
    g.history = [...g.history.slice(-5),g.index];
  }
  leave(at,!won);
  return u;
};

// Where the standing orders want this character to be
G.road.aim = c => {
  const o = duty(c); if (o.place != null && o.goal !== 'quests') return L[o.place];
  if (o.goal !== 'quests') return c.trip ? L[c.trip.at].k === 'wild' ? L[c.trip.at] : null : null;
  let z = G.ZONE[c.qzone]; if (!z || !G.nextQuest(c, z) || c.lvl > z.hi + 2) z = G.bestZone(c); if (!z) return null; c.qzone = z.n;
  const s = G.nextQuest(c, z); return placeFor(z.n, s && s.s, c);
};

// The inn lends two independent kits for one trip. These are copies of a combat
// loadout only. No character inventory, character slot or reward roll belongs to them.
const partyCombat = () => globalThis.Combat || require('./combat.js');
// A company is an order for one existing expedition. It can only take a
// direct protected road. The captain owns the haul. The companion never
// gets a second bag or a second activity clock.
const companyMaster=(c,z)=>{
  const qs=G.ZONE[z]?.qs[c.f];
  return !!qs?.length&&!G.risky(c,z)&&(c.zones[z]||0)>=(qs[2]?.leader?3:1);
};
G.road.earnedSeat=c=>Object.keys(c.zones).some(z=>companyMaster(c,z));
G.road.companyStops=c=>{
  const base=L[c.at];
  if(!base||!G.welcome(c,base)||G.risky(c,base.z))return [];
  return base.to.map(([i])=>L[i]).filter(p=>p.k==='wild'&&p.z===base.z&&companyMaster(c,p.z)&&
    p.m.some(m=>!m[5])&&p.to.some(([i])=>i===base.i));
};
const mateFor=id=>id&&G.acct?.chars.find(w=>w.id===id);
G.road.companyIssue=(c,w)=>{
  if(!w||w.id===c.id||w.f!==c.f)return 'Choose another hero of your faction.';
  if(!G.road.parked(w)||w.act||w.spoils||w.grief>c.t||w.owed>c.t)return 'Finish their other activity first.';
  if(w.at!==c.at)return 'Meet at '+G.t(L[c.at].n)+'.';
  if(!w.st.kills)return 'Win their first fight by hand.';
  if(Math.abs(w.lvl-c.lvl)>5)return 'Stay within five levels.';
  return '';
};
G.road.companyPotion=id=>typeof id==='string'&&Object.hasOwn(G.CONS,id)&&
  G.CONS[id].kind==='potion'&&['hp','mp'].includes(G.CONS[id].t)&&G.CONS[id].amt>0;
const companyCheck=(c,o)=>{
  if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!['mate','size','stop','limit','linen','focus','story','investigate','potion'].includes(k))||
    (o.linen!==undefined&&![0,1,4].includes(o.linen))||
    (o.focus!==undefined&&![0,1,2].includes(o.focus))||
    (o.potion!==undefined&&o.potion!==''&&!G.road.companyPotion(o.potion))||
    (o.investigate!==undefined&&(o.investigate!==true||o.story||!G.storyPrey(c,o.stop)))||
    (o.story!==undefined&&(o.story!==true||!G.storyDuel?.(c,o.stop)))||
    ![3,12,60,240].includes(o.limit)||![1,2].includes(o.size)||
    !G.road.companyStops(c).some(p=>p.i===o.stop)||!(o.mate===null||typeof o.mate==='string'))
    return 'Choose a mastered local patrol.';
  if(!G.road.parked(c)||c.act||c.spoils||c.owed>c.t)return 'Finish your other activity first.';
  return o.mate===null?'':G.road.companyIssue(c,mateFor(o.mate));
};
function companyLeg(c,returning){
  const t=c.trip,p=t.party,dest=returning?t.base:p.stop;
  const [,yd]=L[t.at].to.find(([i])=>i===dest);
  t.home1=returning?1:0;t.go=dest;
  leg(c,{to:dest,sec:walkSec(c,L[t.at],L[dest],yd)});
  return true;
}
function companyPreview(c){
  const t=c.trip,p=t.party,site=L[t.at],available=site.m.filter(m=>!m[5]);
  const pool=available.filter(m=>m[3]<=c.lvl+2&&m[4]>=c.lvl-7);
  if(p.story){
    const q=G.nextQuest(c,G.ZONE[site.z]),m=q.s.aim[0];
    const boss=G.newMob(q.s.leader,m[2],Math.min(c.lvl+1,Math.max(m[3],q.lvl)),
      {o:{hunt:q.i,trait:q.s.trait,elite:1,model:m[1]}});
    t.ahead={m:[boss]};
    t.phase='work';t.from=c.t;t.end=c.t+45;
    return;
  }
  t.ahead={m:Array.from({length:p.size},()=>{
    const m=(p.investigate&&G.storyPrey(c,p.stop))||pick(pool.length?pool:available);
    return G.newMob(m[1],m[2],ri(m[3],Math.max(m[3],Math.min(m[4],c.lvl+2))));
  })};
  t.phase='work';t.from=c.t;t.end=c.t+8;
}
function companyPack(c,p){
  const w=mateFor(p.mate);
  function fighter(h,last){
    const s=G.cur(h),elapsed=Math.max(0,c.t-(p.restAt??c.t)),rate=G.myRate(h);
    const hp=Math.min(1,(last?.hp??((h.hp??s.hp)/s.hp))+elapsed*.025);
    const res=s.mana?Math.min(1,(last?.res??((h.mp??s.mana)/s.mana))+elapsed*.025):undefined;
    // The ordinary Road already weights creatures against the captain.
    // Apply only the partner's relative strength here.
    const power=h===c?1:clamp(Math.sqrt((G.road.power(rate)/G.road.power(G.myRate(c)))*(rate.ehp/G.myRate(c).ehp)),.55,1.55);
    return {cls:h.cls,n:h.name,level:h.lvl,race:h.race,spec:h.spec,body:h.body,gear:{...h.eq},appearance:G.look(h),
      ...G.training(h),power,hp:Math.max(.01,hp),res,bag:{},rotation:(globalThis.Loadout || require('./loadout.js')).fit(h.plan,h.cls,h.spec,h.race),
      cd:!last?.cd?G.combatCooldowns(h,c.t):Object.fromEntries(Object.entries(last.cd).map(([k,v])=>[k,Math.max(0,v-elapsed)]))};
  }
  const mobs=c.trip.ahead.m.map(m=>armed(c,m)),help=[];
  if(p.story){
    const s=G.stories[L[p.stop].z],level=mobs[0][1].level;
    if(s.healer)mobs.push(['healer',{n:s.healer,level,power:.60,x:4,z:10}]);
    else {
      mobs.push(['brute',{n:s.runner,kind:'humanoid',level,hp:.19,power:.72,x:3,z:6}]);
      for(const n of s.guards)help.push(['brute',{n,kind:'humanoid',level,power:.55}]);
    }
  }
  return {seed:Math.floor(R()*2**31),party:{chapter:'company',selected:'a',focus:p.focus,story:p.story},
    me:fighter(c,p.lead),...(w&&{ally:fighter(w,p.partner)}),mobs,help};
}
function companyHome(c){
  const t=c.trip,p=t.party,w=mateFor(p.mate);
  const resume=c.duty.again;
  c.duty.again=0;
  arrive(c,t.base,'walk');
  c.duty.again=resume;
  if(w){
    // Only this boundary mutates the parked companion. Account saves and
    // realm transactions commit it with the captain, including catch-up.
    const settle=()=>{
      if(w.job)w.job.t0+=Math.max(0,c.t-t.since);
      w.t=Math.max(c.t,w.t);
      if(p.partner){
        const s=G.cur(w);
        G.finishCooldowns(w,p.partner.cd,p.restAt??c.t);
        w.hp=Math.round(s.hp*Math.max(.5,p.partner.hp));
        if(s.mana)w.mp=Math.round(s.mana*p.partner.res);
      }
      p.shared=G.addXP(w,p.shared||0);
    };
    if(G.road.settleMate)G.road.settleMate(w,settle);
    else settle();
  }
  c.last.company={...c.companyPlan,limit:p.limit,size:p.size,name:w?.name,count:p.count,shared:p.shared||0,healed:p.healed||0,
    reason:p.reason||'Recalled',last:p.last,intercept:p.intercept,used:p.used,packed:p.packed,partnerUsed:p.partnerUsed,bottles:p.bottles,drank:p.drank,drinkers:p.drinkers};
  G.road.maintain(c,c.last.company);
  say(c,'Patrol home. '+c.last.company.reason+'.','good');
}
function companySettle(c,r){
  const t=c.trip,p=t.party,pull=t.pull,site=L[t.at],s=G.cur(c);
  if(!pull||r.hp==null||pull.party?.chapter!=='company')return null;
  const fallen=r.hp<=0||r.ally?.hp<=0;
  const escaped=p.story&&r.win&&!r.kills.includes(0);
  const win=r.win&&!fallen&&!escaped;
  const dead=win?pull.mobs.filter(([,m],i)=>m.src&&r.kills.includes(i)).map(([,m])=>({...m.src,hp:0})):[];
  t.pull=null;t.phase='work';p.count++;
  G.finishCooldowns(c,r.cd);
  p.lead={hp:r.hp,res:r.res,cd:r.cd};p.partner=r.ally;p.restAt=c.t;
  p.healed=(p.healed||0)+(r.healed||0);
  p.last={mob:pull.mobs[0][1].n,hp:r.hp,ally:r.ally?.hp,secs:r.secs};
  c.hp=Math.max(1,Math.round(r.hp*s.hp));
  if(s.mana)c.mp=Math.round(r.res*s.mana);
  if(dead.length){
    // Only a separately chosen interception can award its one named leader.
    // Supporting enemies never generate additional loot rolls.
    const fight={s,m:dead[0],adds:[],dead,resolvedKills:true,tracking:!p.story,over:'win',played:0};
    earn(c,site,()=>{G.endFight(c,G.ZONE[site.z],fight);return 0;});
    c.F=c.ph=null;

  }
  if(p.story&&r.mended!=null){
    p.intercept=r.mended?'The whistler restored '+r.mended+' health to the North Wind.':'No healing reached the North Wind.';
    if(r.broken)p.intercept+=' Mend interrupted ×'+r.broken+'.';
  }else if(p.story)p.intercept=r.patrol?'The call brought reinforcements.':r.stopped?'The runner fell before the call.':'No reinforcements arrived.';
  p.reason=escaped?'The leader escaped':!win?(fallen?'A hero fell':'Withdrew'):p.story?'Interception complete':p.investigate&&t.discovery?'Clue found':p.recall?'Recalled':t.relics?.length?'Found a relic':
    G.used(c)>=G.slots(c)?'Bags full':p.count>=p.limit?'Order complete':null;
  if(p.reason)partyReturn(c);
  else companyPreview(c);
  return {n:dead.length,streak:0};
}

const partyFighter = (c, cls, hp, res) => {
  const C = partyCombat(), priest = cls === 'priest', race = priest ? 'human' : c.race;
  const rotation = C.defaults(cls, 0, race);
  rotation.bag = {};
  rotation.slots = priest
    ? ['smite','flash','wordwarding','contritionheal','restorex','pain','silence','scream','unravelmagic','unravelenemy','warmedallion','refusefall']
    : ['charge','hamstring','valiantblow','pommelstrike','cutoff','finishoff','overwhelm','heavyblow','disarm','warmedallion','shout','berserkfury'];
  return {cls, n:priest ? 'Eda' : c.name, level:20, race, spec:0, body:priest ? 'female' : c.body,
    ...(!priest && {appearance:G.look(c)}), power:1, rotation, bag:{}, hp, ...(res != null && {res})};
};
G.road.partyPack = (c, p = c.trip.party) => {
  if(p.chapter==='company')return companyPack(c,p);
  const chapel = p.chapter === 'chapel', alone = p.mode === 'solo';
  const remaining = cds => Object.fromEntries(Object.entries(cds || {}).map(([id, secs]) => [id, Math.max(0, secs - (c.t - p.restAt))]));
  const lookout = ['brute', {n:'Lookout', kind:'humanoid', x:chapel ? 4 : 3, z:chapel ? 5 : 6, hp:.19, level:20, power:1}];
  const patrol = n => ['brute', {n, kind:'humanoid', level:20, power:.8}];
  return {
    seed:chapel ? 29 : 11,
    party:{chapter:p.chapter, fixed:p.mode !== 'switch', selected:p.mode === 'priest' ? 'p' : 'a'},
    me:{...partyFighter(c, 'warrior', p.hp ?? (alone ? 1 : .72), p.rage), cd:remaining(p.cd)},
    ...(!alone && {ally:{...partyFighter(c, 'priest', p.ally?.hp ?? 1, p.ally?.res ?? 1), cd:remaining(p.ally?.cd)}}),
    mobs:chapel ? [['brute', {n:'Keeper', kind:'humanoid', leader:true, x:0, z:4, level:20, power:1.35}], lookout]
      : [lookout, ['beast', {n:'Hound', kind:'beast', x:-2, z:8, level:20, power:.85}]],
    help:chapel ? [patrol('Gate guard'), patrol('Yard guard')] : [patrol('Patrol')]
  };
};

// A lesson uses an existing road, the normal single trip clock and the same Combat
// pack in both clients. Only the equipment and injuries of the borrowed roles travel.
G.road.partyStop = c => {
  const {T} = tree(c, c.at, true);
  let best = null;
  for (const p of L) if (p.k === 'wild' && T[p.i] < 1e12 && (!best || T[p.i] < T[best.i])) best = p;
  return best;
};
G.road.partyScene = (c, pack) => {
  const p = L[c.trip.at], flat = ([type, m]) => ({...m, type});
  const f = partyCombat().make(pack.me.cls, pack.me);
  return {seed:pack.seed, party:pack.party, partySpec:pack, ally:pack.ally,
    place:p.n, look:G.ZONE[p.z].look, hour:new Date(c.t * 1000).getHours(),
    me:{...pack.me, name:f.n, lvl:f.level, gear:pack.me.gear||(c.cls === 'warrior' ? {...c.eq} : {}), hp:f.hp, maxHp:f.max, res:f.res},
    mobs:pack.mobs.map(flat), help:pack.help.map(flat), adds:[], cues:[]};
};
// Use actual combat events in the trip report. Nothing here grants kill credit.
G.road.partyResult = F => {
  const r = partyCombat().result(F);
  const patrol = F.log.filter(e => e.k === 'join').length;
  const whistler = F.foes[1]?.whistler;
  const runner = patrol || whistler ? null : F.story ? F.foes[1] : F.foes.find(m => m.n === 'Lookout');
  const last = runner && F.log.findLast(e => e.k === 'hit' && e.on === runner.side && e.hp <= 0);
  const blow = F.log.find(e => e.k === 'hit' && e.ab === 'mcrush');
  return {win:r.win, how:r.how, hp:r.hp, res:r.res, secs:r.secs, cd:r.cd,
    ...(F.ally && {ally:{hp:Math.max(0, F.ally.hp) / F.ally.max, res:(F.ally.C.shapes?F.ally.mana:F.ally.res) / 100, cd:partyCombat().cooldowns(F,F.ally)}}),
    kills:r.kills, healed:F.log.reduce((sum, e) => sum + (e.k === 'heal' && e.by === 'p' && e.on === 'a' ? e.amt : 0), 0),
    ...(whistler&&{
      mended:F.log.reduce((n,e)=>n+(e.k==='heal'&&e.ab==='mheal'&&e.id===F.foes[0].side?e.amt:0),0),
      broken:F.log.filter(e=>e.k==='castStop'&&e.ab==='mheal'&&e.id===F.foes[1].side).length
    }),
    patrol, stopped:last?.who,
    ...(blow && {blow:{on:blow.on, amount:blow.dmg}})};
};
const partyLeg = (c, returning) => {
  if(c.trip.party.chapter==='company')return companyLeg(c,returning);
  const t = c.trip, p = t.party, dest = returning ? t.base : p.stop;
  t.home1 = returning ? 1 : 0; t.go = dest;
  const path = route(c, t.at, dest, true);
  // The inn lends a ride in both directions. Use the actual stops on the map.
  const l = path?.legs[0];
  if (!l) return false;
  const sec = Math.min(l.sec, 5);
  leg(c, {to:l.to, sec});
  return true;
};
const partyHome = c => {
  if(c.trip.party.chapter==='company')return companyHome(c);
  const t = c.trip, p = t.party;
  // Practice must not consume the gatherer's next safe detour.
  const priorLoss = c.last?.avoidGoal ? {avoidGoal:c.last.avoidGoal, at:c.last.at} : c.last?.party?.priorLoss;
  merge(t.home.bag, c.bag); c.bag = t.home.bag; c.gold += t.home.gold;
  c.trip = null; c.at = t.base;
  c.last = {t:c.t, at:c.at, how:'party', sec:c.t - t.since, kills:t.kills, xp:0, gold:0, items:{}, worth:0, wild:0, won:0,
    party:{mode:p.mode, stop:p.stop, staff:!!p.staff, scout:!!p.scout, outcome:p.outcome || 'home', fights:p.fights, priorLoss}};
  G.setAct(c, null); G.road.resume(c);
};
const partyReturn = c => {
  const t = c.trip;
  if(t.party.chapter==='company'&&t.pull?.auto){
    t.party.recall=1;
    delete t.party.takeNext;
    return '';
  }
  if (t.phase === 'fight') return 'Retreat from the fight first.';
  if (t.home1) return '';
  if (t.phase === 'walk') {
    // A recall while walking retraces only the distance actually traveled.
    const back = Math.max(0, c.t - t.from);
    t.from = c.t; t.to = t.at; t.end = c.t + back; t.home1 = 1; t.go = t.base;
  } else if (!partyLeg(c, true)) partyHome(c);
  return '';
};
const partyPreview = c => {
  if(c.trip.party.chapter==='company')return companyPreview(c);
  const t = c.trip, p = t.party;
  const {mobs} = G.road.partyPack(c);
  t.phase = 'work'; t.from = c.t;
  t.ahead = {m:mobs.map(([type, o]) => G.newMob(o.n, type === 'beast' ? 'Beast' : 'Humanoid', o.level))};
  // Unattended orders fight on the road and pass the chapel. The route never
  // strands an absent player at an optional decision.
  t.end = c.t + (p.chapter === 'chapel' ? 45 : 12);
};
const partySettle = (c, r) => {
  if(c.trip.party.chapter==='company')return companySettle(c,r);
  const t = c.trip, p = t.party;
  if (!t.pull || t.pull.party?.chapter !== p.chapter || r.hp == null) return null;
  const dead = r.hp <= 0 || r.ally?.hp <= 0;
  const outcome = dead ? 'death' : r.win ? 'win' : 'retreat';
  const n = r.kills?.length || 0;
  p.fights.push({chapter:p.chapter, outcome, n, secs:r.secs, healed:r.healed || 0, patrol:r.patrol || 0, stopped:r.stopped,
    blow:r.blow, hp:r.hp, allyHp:r.ally?.hp, mana:r.ally?.res});
  t.kills += n; t.pull = null; t.phase = 'work';
  p.hp = r.hp; p.rage = r.res; p.ally = r.ally; p.cd = r.cd; p.restAt = c.t; p.outcome = outcome;
  if (dead) { p.staff = false; partyHome(c); }
  else if (r.win && p.chapter === 'road' && r.ally) {
    p.staff = true; p.chapter = 'chapel'; partyPreview(c);
  } else {
    p.scout = r.win && p.chapter === 'chapel';
    partyReturn(c);
  }
  return {n, streak:0};
};
// Compute a single unattended result, then spend its duration on the expedition
// clock. The pending result is private in trip.pull until the fight settles.
const partyAuto = c => {
  const t = c.trip, C = partyCombat(), link = globalThis.HuntLink || require('./hunt-link.js');
  const F = link.begin(C, t.pull);
  if (F.ally) C.select(F, null);
  F.a.ctl = 'away';
  C.run(F);
  t.pull.auto = G.road.partyResult(F);
  t.end = c.t + F.t;
};
// Examine the same post-rest percentages that companyPack will use. Record
// the dose on the pre-rest state so natural recovery is applied exactly once.
function shareSupplies(c,p){
  const rest=Math.max(0,c.t-p.restAt)*.025;
  const members=[{h:c,last:p.lead}],mate=mateFor(p.mate);
  if(p.partner&&mate)members.push({h:mate,last:p.partner});
  function treat(id,limit){
    const item=G.CONS[id],mana=item.t==='mp',key=mana?'res':'hp';
    const patient=members.map(({h,last})=>({h,last,max:G.cur(h)[mana?'mana':'hp'],pct:last[key]+rest}))
      .filter(x=>x.max&&x.pct<limit).sort((a,b)=>a.pct-b.pct)[0];
    if(!patient||!G.take(c,id,1))return false;
    patient.last[key]+=Math.min(1-patient.pct,item.amt/patient.max);
    if(item.kind==='potion'){
      p.drank=(p.drank||0)+1;
      (p.drinkers??=[]).push(patient.h.name);
      p.nextPotion=c.t+120;
    }else{
      p.used=(p.used||0)+1;
      if(patient.h!==c)p.partnerUsed=(p.partnerUsed||0)+1;
    }
    return true;
  }
  if(p.bottles>(p.drank||0)&&c.t>=(p.nextPotion||0)&&treat(p.potion,.35))return;
  if(p.packed>(p.used||0))treat('n_4105',.70);
}
const partyAttack = (c, auto = false) => {
  const t = c.trip;
  if(t.party.chapter==='company'&&t.party.count&&t.end-c.t>3){
    t.party.takeNext=1;
    return '';
  }
  if (t.phase !== 'work' || !t.ahead || t.pull || t.home1) return 'The party has already moved on.';
  const p=t.party;
  if(p.chapter==='company'&&p.lead)shareSupplies(c,p);
  const pack = G.road.partyPack(c);
  t.pull = pack; t.ahead = null; t.phase = 'fight'; t.from = c.t; c.ph = c.F = null;
  const take=t.party.takeNext;
  delete t.party.takeNext;
  if (auto&&!take || !G.road.pull(c, pack)) partyAuto(c);
  return '';
};
const partyStep = (c, max) => {
  const t = c.trip;
  if (t.phase === 'fight' && !t.pull?.auto) {
    if (c.t - t.from < 600) return Math.min(max, 600 - (c.t - t.from));
    partyAuto(c);
  }
  const left = t.end - c.t;
  if (left > 1e-6) {
    const dt = Math.min(max, left);
    t.sup = Math.max(0, t.sup - dt); t.warm += dt;
    return dt;
  }
  if (t.phase === 'fight') partySettle(c, t.pull.auto);
  else if (t.phase === 'walk') {
    delete t.approach; delete t.lift; t.at = t.to; t.to = null; t.phase = 'camp';
    if (t.at !== t.go) partyLeg(c, !!t.home1);
    else if (t.home1) partyHome(c);
    else partyPreview(c);
  } else if (t.party.chapter === 'chapel') partyReturn(c);
  else if(t.party.story){t.party.reason='Passed the ambush';partyReturn(c);}
  else partyAttack(c, true);
  return 0;
};

// ---------- leaving and coming home ----------
const merge = (into, bag) => { for (const id in bag) into[id] = (into[id] || 0) + bag[id]; };
const say = (c, m, k, g, id) => G.log(c, m, k, g, id);
G.road.first = c => { // the inn a new character starts from
  const z = G.bestZone(c).n, w = G.placesIn(z).filter(p => p.k === 'wild').sort((a, b) => a.lo - b.lo)[0]; const inn = L.filter(p => p.k !== 'city' && G.welcome(c, p) && G.CONT[p.z] === G.CONT[z]).sort((a, b) => far(a, w) - far(b, w))[0];
  c.at = inn.i; c.qzone = z; c.life = {on:1, sec:0, began:0}; duty(c); return inn;
};
// Existing saves and boosted previews keep their standing orders.
// Local excursions leave the main hunt untouched. Keep all the stops
// available so that friends can choose a shorter or harder outing.
const starts={
  human:[4,6,2,5],dwarf:[11,9,13,10],gnome:[11,9,12,10],elf:[17,21,18,19],
  orc:[34,31,32,35],troll:[34,31,33,35],horned:[39,38,41,40],undead:[45,48,49,46],
  skyhigh:[26,24,27,28],skywild:[26,24,25,28]
};
G.road.localTrail=c=>c.lvl<=10?(starts[c.race]||[]).map(i=>L[i]):[];
G.road.firstFire=c=>{
  if(!G.road.parked(c)||c.act||!c.fireLesson||c.campcd>c.t||!c.prof['First Aid'])return 'The practice fire is unavailable.';
  // The inn lends the kit and the first aid feature. Neither enters trade.
  const trial={...c,bag:{n_4102:1,n_4116:1},log:[]};
  const why=G.makeCamp(trial,'n_4116');
  if(why)return why;
  c.camp=trial.camp;c.campcd=trial.campcd;c._d=1;delete c.fireLesson;
  say(c,'You light your first campfire. The first aid kit grants Stamina.','camp');
  return '';
};
G.road.debut = c => {
  let inn = G.road.first(c);
  if(c.lvl===1){
    if(c.race==='orc'||c.race==='troll'){c.at=30;inn=L[30];}
    c.fireLesson=1;
  }
  if (c.lvl === 1) { c.patrols = {}; c.relicLesson = 'locked'; c.duty.again = 0; }
  return inn;
};
G.road.mastery = (c, zone = L[c.trip?.at]?.z) => {
  const quests = G.ZONE[zone]?.qs[c.f];
  if (!c.patrols || !quests) return null;
  // The opening hunts teach fury, guard and drain. Elsewhere learn the local quarry.
  const need = quests[2]?.leader ? 3 : 1, done = Math.min(need, c.zones[zone] || 0);
  return {zone, need, done, on:done === need && !!c.patrols[zone]};
};
const manual = c => G.road.mastery(c)?.on === false;
const PACK = /^(food|potion|elixir|flask|bandage|fire|camp)$/;
G.road.packable = (c, id) => { const it = G.item(id); return !!(it && it.cons && PACK.test(it.cons.kind)); };
function supplies(c,bag){
  for(const [id,n] of Object.entries(c.packed||{[c.set.food]:4,[c.set.elixir]:4,[c.set.potion]:5})){
    const k=Math.min(n,c.bag[id]||0);
    if(id&&k>0)bag[id]=k;
  }
}
function debitPack(c,bag){
  for(const id in bag){c.bag[id]-=bag[id];if(!c.bag[id])delete c.bag[id];}
}
// pack: {id:n} of consumables. Without one, the character takes what their settings use.
G.road.start = (c, {to, pack, orders, party, company} = {}) => {
  if (c.trip||G.road.deployed(c)) return 'You are already out.'; if (c.fly) return 'You are still travelling.'; if (c.grief > c.t) return 'You are being patched up.';
  let stop;
  if(company!==undefined){
    if(party!==undefined||pack||orders||to!=null)return 'Choose a single trip.';
    const issue=companyCheck(c,company);
    if(issue)return issue;
    stop=L[company.stop];
  }else if (party !== undefined) {
    if (!['switch', 'warrior', 'priest', 'solo'].includes(party) || pack || orders || to != null) return 'Choose a valid party for this trip.';
    if (!G.road.parked(c) || c.act || c.spoils) return 'Finish your current activity at the inn first.';
    stop = G.road.partyStop(c);
    if (!stop) return 'There is no road from this inn.';
  }
  const needed=!company&&G.toolNeeded(c,orders?.goal??c.duty?.goal);
  if(needed)return 'Pack your '+needed+' in Bags first.';
  if (orders) { const e = G.road.order(c, orders); if (e) return e; }
  if (to != null && !L[to]) return 'There is no such place.';
  if (to != null) { duty(c).place = to; if (duty(c).goal === 'quests' && L[to].k !== 'wild') duty(c).place = to; }
  const bag = {}, home = {gold:c.gold, bag:c.bag};
  if (pack) { for (const id in pack) { const n = pack[id]; if (!Object.hasOwn(c.bag, id) || !(n > 0) || !Number.isInteger(n) || c.bag[id] < n) return 'You do not have that to pack.'; if (!G.road.packable(c, id)) return 'Only food, drink, potions and camp supplies can be packed.'; } Object.assign(bag, pack); c.packed = {...pack}; }
  else if (!stop) supplies(c,bag);
  if(company?.potion&&G.loose(c,company.potion))bag[company.potion]=Math.min(2,G.loose(c,company.potion));
  if(company?.linen&&c.bag.n_4105)bag.n_4105=Math.min(company.linen,c.bag.n_4105);
  debitPack(c,bag);
  // Debit the departure pack before calculating what is missing at home.
  // Never deliver finished work into an already packed expedition.
  if(c.stock&&c.stock.maker!==c.id&&c.stock.maker!==company?.mate){
    const maker=mateFor(c.stock.maker);
    if(maker&&!maker.job)replenish(c,maker);
  }
  c.trip = {at:c.at, to:null, phase:'camp', end:c.t, from:c.t, since:c.t, base:c.at, home, sup:K.supplies, warm:0, wild:0, find:null, prize:null, hunted:null, heat:0, kills:0, start:{...bag}, go:to == null ? null : to};
  if (to != null && to === c.grave?.at) c.trip.reclaim = to;
  if (to != null) delete c.roadProgress;
  delete c.cityDoor;
  c.gold = 0; c.bag = bag; c.fly = null; G.setAct(c, {t:'road'});
  if (stop) {
    if(company){
      c.companyPlan={...company};
      delete c.companyPlan.story;
      delete c.companyPlan.investigate;
      c.trip.party={...company,chapter:'company',count:0,packed:bag.n_4105||0};
      if(company.potion)c.trip.party.bottles=bag[company.potion]||0;
      if(company.story||company.investigate){c.trip.party.limit=1;c.trip.party.size=1;}
    }else c.trip.party = {mode:party, stop:stop.i, chapter:'road', fights:[]};
    partyLeg(c, false);
  }
  return '';
};
// Only the active quest at this exact stop can be changed. A fight already
// under way pays its normal XP and drops even if we call the leader now.
G.road.contract = c => {
  if (c.act?.t !== 'road' || c.trip?.phase !== 'work' || c.duty?.goal !== 'quests') return null;
  const p = L[c.trip.at], here = G.road.questPlace(c, p.z);
  if (here?.p !== p || !here.q.s.leader) return null;
  const {q} = here, z = G.ZONE[p.z], progress = G.huntProgress(c, z, q);
  const fighting = c.ph?.k === 'fight' && c.F && !c.F.over;
  const remaining = Math.max(0, q.s.need - progress - (fighting ? 1 + c.F.adds.length : 0));
  const skip = progress < 2 ? 0 : remaining;
  const paired = G.huntPairs(c,z,q), canPair = remaining >= 2;
  const meat = Object.keys(c.bag).find(id => G.MATS[id]?.g === 'meat' && G.loose(c, id) > 0) || null;
  const challenge = G.huntTrial(c,z,q), m = challenge === 'fighting' ? c.F.m : null;
  const windup = m?.strikeAt && !m.struck ? Math.max(0, m.strikeAt - c.F.t - (c.carry || 0)) : 0;
  return {q, z, progress, meat, skip, canPair, paired, fee:5*(q.i+1), challenge, windup};
};
const bountyOrder = (c, o) => {
  if (Object.keys(o).length !== 3 || !Object.hasOwn(o, 'zone') || !Object.hasOwn(o, 'choice') ||
      ![0, 1, 'auto', 'bait', 'challenge', 'pairs', 'single'].includes(o.choice)) return 'That hunt order is not valid.';
  const h = G.road.contract(c);
  if (!h || o.bounty !== h.q.i || o.zone !== h.z.n) return 'That hunt is no longer active.';
  if (o.choice === 'pairs' || o.choice === 'single') {
    const enable = o.choice === 'pairs';
    if (!h.canPair || h.paired === enable) return 'That hunting order is no longer available.';
    if (enable) c.trip.pairs = {zone:h.z.n, index:h.q.i};
    else delete c.trip.pairs;
    if (c.trip.phase !== 'fight') c.trip.ahead = null;
    say(c, enable ? 'Hunting in pairs until ' + h.q.s.leader + ' arrives.' : 'Hunting one at a time again.', 'quest');
  } else if (o.choice === 'challenge') {
    if (h.challenge !== 'open') return 'You can only challenge once, before the leader arrives.';
    if (c.gold < h.fee) return 'You need more copper in your pack.';
    c.gold -= h.fee; c.trip.ahead = null;
    (c.trials ||= {})[h.z.n] = {index:h.q.i};
    say(c, 'Double bounty on ' + h.q.s.leader + '. Entry cost', 'quest', h.fee);
  } else if (o.choice === 'bait') {
    c.trip.ahead = null; if (!h.skip) return 'You cannot lure the leader now.';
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
const readyKey = rule => typeof rule === 'string' && rule.startsWith('ready:') && Object.hasOwn(G.RELICS, rule.slice(6)) ? rule.slice(6) : null;
G.road.relicTiming = (c, k, t = c.trip) => {
  const rank = c.relics?.[k] || 0, need = K.carry[Math.min(2, rank)];
  const found = t?.relics?.includes(k) ? t.found?.[k] ?? t.since : null;
  const eligible = found == null ? null : found + need;
  return {rank, need, eligible, roadOnly:rank === 2, left:eligible == null ? need : Math.max(0, eligible - c.t)};
};
const loseRelics = t => {
  for (const k of t.relics || []) (t.relicResults ||= []).push({k, outcome:'lost'});
  delete t.relics; delete t.found; delete t.trackBefore;
};
G.road.order = (c, o) => {
  if (c.trip?.party) return 'Return to the inn to change the route.';
  if (!o || typeof o !== 'object' || Array.isArray(o)) return 'Those orders are not valid.';
  if (c.trip?.roam) return 'Return to the road to change orders.';
  if (c.relicLesson && (o.returnOn === 'relic' || readyKey(o.returnOn) || o.relic != null))
    return 'Bring your first relic home before planning relic hunts.';
  if (Object.hasOwn(o,'patrol')) {
    const state = G.road.mastery(c);
    if (!state || state.zone !== o.zone || c.trip?.phase !== 'work' || !c.trip.ahead ||
        ![0,1].includes(o.patrol) || Object.keys(o).length !== 2 || state.done < state.need)
      return 'Finish the local hunts before assigning a patrol.';
    c.patrols[state.zone] = o.patrol;
    say(c, o.patrol ? 'Patrolling the area under orders.' : 'Choose your next fight.', 'quest');
    return '';
  }
  if (Object.hasOwn(o,'gatherSpot')) {
    const t = c.trip, g = t?.gather, i = o.gatherSpot;
    if (!g || t.phase !== 'work' || g.goal !== c.duty.goal || g.place !== t.at ||
        (i !== null && (!Number.isInteger(i) || !G.road.field(g.place,g.resource).sites[i])) ||
        o.resource !== g.resource || o.place !== g.place || Object.keys(o).length !== 3) return 'That gathering route has changed.';
    g.pin = i;
    return '';
  }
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
    returnOn:v => !!readyKey(v) || ['', 'upgrade', 'rare', 'relic', 'cloth10', 'cloth25', 'meat10', 'meat25'].includes(v),
    goal:v => ['quests', 'hunt', 'Mining', 'Herbalism', 'Fishing'].includes(v), foe:v => ['hunt', 'fight', 'even', 'avoid'].includes(v), pace:v => typeof v === 'string' && Object.hasOwn(K.flee, v), hours:v => Number.isInteger(v) && v >= 1 && v <= 12, again:v => v === 0 || v === 1, place:v => v === null || (Number.isInteger(v) && !!L[v])};
  for (const k in o) if (!Object.hasOwn(ok, k) || !ok[k](o[k])) return 'Those orders are not valid.';
  if (G.road.isGather(o.goal) && !c.prof[o.goal]) return `You have not learned ${o.goal}.`;
  if(G.toolNeeded(c,o.goal))return 'Pack your '+G.tools[o.goal]+' in Bags first.';
  if (Object.hasOwn(o,'relic') && (c.trip || c.fly)) return 'Change relics at an inn.';
  const place = Object.hasOwn(o, 'place') ? o.place : d.place;
  if (o.quarry != null && ((o.goal || d.goal) !== 'hunt' || !G.road.prey(c, L[place]).some(m => m[0] === o.quarry))) return 'That creature cannot be hunted here.';
  if (o.goal || place !== d.place) {
    d.quarry = null;
    delete c.roadProgress;
    if (c.trip) delete c.trip.reclaim;
  }
  if (c.trip && o.goal && o.goal !== d.goal) {
    delete c.trip.gather;
    if (G.road.isGather(o.goal)) delete c.trip.fieldPos;
    if (c.ph?.k === 'scout' || c.ph?.k === 'gather') c.ph = null;
  }
  if (c.trip && o.goal) { delete c.trip.pin; delete c.trip.enterField; }
  Object.assign(d, o); if (c.trip) c.trip.ahead = null; if (c.trip && o.goal === 'quests') c.trip.go = null; return '';
};
// Walk to a place. Passing an inn on the way banks the haul there.
G.road.go = (c, i) => {
  if (c.trip?.party) return 'Return to the inn to change the route.';
  const t = c.trip, p = L[i]; if (!p) return 'There is no such place.'; if (!t) return G.road.start(c, {to:i}); if (t.phase === 'fight') return 'Not in the middle of a fight.'; if (busy(c)) { t.then = ['go', i]; return ''; }
  if (c.act && c.act.t === 'inst') G.setAct(c, {t:'road'});
  const requested = () => {
    delete c.roadProgress;
    t.reclaim = i === c.grave?.at ? i : null;
  };
  if (i === t.at && t.phase !== 'walk') { requested(); t.go = i; t.home1 = 0; t.stay = 0; t.phase = p.k === 'wild' ? 'work' : 'camp'; return ''; }
  const r = route(c, t.at, i, 1); if (!r) return `There is no way to ${p.n} on foot from here.`;
  delete t.pin; delete t.enterField;
  requested(); t.go = i; t.home1 = 0; if (p.k === 'wild') duty(c).place = i; if (r.legs.length) leg(c, r.legs[0]); else if (t.to !== i) leg(c,{to:i,sec:0}); return '';
};
// Join a real segment, not the abstract origin of its travel timer.
// Projection is clamped at both junctions. Positions here are local metres.
function projectRoad(r,x,z,bx,bz){
  const dx=bx-x,dz=bz-z;
  const u=clamp(((r.x-x)*dx+(r.z-z)*dz)/(dx*dx+dz*dz||1),0,1);
  const jx=x+dx*u,jz=z+dz*u;
  return {x:r.x,z:r.z,jx,jz,u,sec:Math.hypot(jx-r.x,jz-r.z)/5};
}
function closestEntry(at,r,routes){
  const a=origins[at];
  let best;
  for(const route of routes)for(const p of route.parts){
    const q=projectRoad(r,p.x-a.x,p.z-a.z,p.bx-a.x,p.bz-a.z);
    if(best&&q.sec>=best.sec)continue;
    const u=(p.start+p.length*q.u)/(route.length||1);
    q.u=route.to===at?1-u:u;
    best=q;
  }
  return best||projectRoad(r,0,5,0,5);
}
G.road.nearestRoad=(at,r)=>closestEntry(at,r,G.road.land(at).routes);
function roadEntry(t,r,l){
  const path=G.road.path(t.at,l.to);
  return closestEntry(t.at,G.hollows?.level(t.at,r.x)?G.hollows.bySite(t.at).door:r,path?[path]:[]);
}
G.road.travelTime=(c,path)=>{
  const t=c.trip,l=path.legs[0],r=t?.roam||t?.fieldPos||(t?.approach?.stop&&G.road.walkPose(c));
  if(!r||!l||l.by==='fly')return path.sec;
  const entry=roadEntry(t,r,l);
  return path.sec+entry.sec-entry.u*l.sec;
};
const leg = (c,l,join) => {
  const t=c.trip;
  if(t.phase==='walk' && t.to===l.to)return;
  const turn=G.road.walkPose(c), r=t.roam||t.fieldPos||(t.approach?.stop?turn:null);
  const back=t.phase==='walk'&&!turn?Math.max(0,c.t-t.from):0;
  // Account for the approach from open ground before joining this road.
  let roadTime=l.sec;
  delete t.bypass;
  if(join)t.approach={...join,stop:true};
  else if(r){
    t.approach=roadEntry(t,r,l);
    roadTime*=1-t.approach.u;
  }
  else if(turn){
    // A new destination branches at the last junction. Retrace only the
    // distance already covered on this road, even on repeated changes.
    const distance=turn.edge!=null?G.road.path(t.at,turn.edge).length*turn.progress:Math.hypot(turn.x,turn.z-5);
    const sec=distance/Math.max(.01,turn.speed);
    t.approach={x:turn.x,z:turn.z,sec};
    if(turn.edge!=null)Object.assign(t.approach,{returnTo:turn.edge,returnU:turn.progress});
  }else delete t.approach;
  delete t.lift;delete t.roam;delete t.fieldPos;delete t.fieldPack;delete t.gather;
  t.phase='walk';t.to=l.to;t.from=c.t;t.end=c.t+roadTime+back+(t.approach?.sec||0);
  if(!t.party)G.forfeitTrial(c);
  c.ph=c.F=t.ahead=null;t.pick=0;
};
G.road.bank = (c, how) => {
  if (c.trip?.party) return partyReturn(c);
  const t = c.trip; if (!t) return 'You are already at an inn.'; if (t.phase === 'fight') return 'Not in the middle of a fight.';
  if (how === 'hearth') {
    if(c.kit?.Hearthstone!==1)return 'You need a n_5821 in your bag.';
    if (c.hearth > c.t) return 'Your n_5821 is still recharging.'; if (t.prize) return `${t.prize.n} is too big for a n_5821. It has to be carried home.`; if (t.relics?.some(k => G.road.relicTiming(c,k).roadOnly)) return 'The relic is too strong for a n_5821. It has to go home by road.'; if (t.hunted && t.hunted.until - c.t < 60) return 'They are too close. The n_5821 takes too long.'; if (busy(c)) { t.then = ['bank', 'hearth']; return ''; }
    c.hearth = c.t + K.hearth; arrive(c, t.base, 'hearth'); return '';
  }
  const n = nearestInn(c, t.at); if (!n) return 'There is no way home on foot. Use your n_5821.'; if (busy(c)) { t.then = ['bank', 'walk']; return ''; } if (!n.legs.length && !G.road.walkPose(c)) { arrive(c, n.i, 'walk'); return ''; }
  delete t.pin; delete t.enterField;
  t.home1 = 1; t.go = n.i; if (c.act && c.act.t === 'inst') G.setAct(c, {t:'road'}); leg(c, n.legs[0]||{to:n.i,sec:0}); return '';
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
    const {need, left, rank} = G.road.relicTiming(c, k, t);
    const result = {k, rank, need, left, outcome:left ? 'early' : 'banked'};
    (t.relicResults ||= []).push(result);
    if (left) {
      // Returning safely too soon preserves the progress earned before the find.
      if (t.trackBefore?.[k] != null) (c.tracks ||= {})[k] = t.trackBefore[k];
      say(c, `${G.RELICS[k].n} needs ${need / H} hours on the road after discovery. Still rank ${rank}.`, 'warn');
      continue;
    }
    result.rank = rank + 1;
    ranks[k] = Math.min(3,(ranks[k] || 0) + 1);
    if (!c.duty.relic) c.duty.relic = k;
    if (k === 'fang') delete c.relicLesson;
    say(c, G.RELICS[k].n + ' reached rank ' + ranks[k] + '.', 'ding');
  }
  G.midgame?.arrive?.(c,i,t);
  G.endgame?.arrive?.(c,i,t);
  c.last = {discovery:t.discovery,chapters:t.chapters,harvested:t.harvested, skipped:t.skipped, detour:t.detour, relicResults:t.relicResults, relics:t.relicResults?.filter(r => r.outcome === 'banked').map(r => r.k), finds:t.finds, t:c.t, at:i, how, sec:c.t - t.since, wild, gold:h.gold, items:h.items, worth:h.worth, kills:t.kills, xp:t.xp || 0, won:t.won || 0, life:now > was ? now : 0}; c.st.trips = (c.st.trips || 0) + 1; if (h.worth > (c.st.best || 0)) c.st.best = Math.round(h.worth);
  c.st.banked = (c.st.banked || 0) + Math.round(h.worth);
  c.losses = 0; say(c, `Safe at ${L[i].n}. You banked a haul worth`, 'good', Math.round(h.worth)); if (now > was) say(c, `Your one life now adds ${now}% to everything you bring home.`, 'good');
  G.setAct(c, duty(c).again ? {t:'road'} : null); c.wake = c.t + K.rest;
  G.road.resume(c);
};
const honor = (c, h) => { h = Math.round(h * (1 + (c.perks['n_5411'] || 0) * .02)); c.honor += h; G.legacy && G.legacy(c); return h; };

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
// A made-up enemy player with gold and a bag, or one who has beaten you before
G.road.stranger = c => { const back = (c.rivals || []).filter(r => Math.abs(r.lvl - c.lvl) <= 4); if (back.length && R() < .45) { const f = pick(back); f.back = 1; return f; } return Object.assign(G.road.makeFoe(c), hoard(c)); };
// The chance a second that one of them strikes now
G.road.prowl = c => c.trip ? G.road.threat(c, L[c.trip.phase === 'walk' && c.trip.to != null ? c.trip.to : c.trip.at]) / H : 0;
const roll = c => {
  const t = c.trip, foe = G.road.findFoe(c);
  if (!foe) return; // No nearby opponent on a multiplayer road.
  if (duty(c).foe === 'hunt' || foe.pair) return G.road.engage(c, foe, c.t + 45);
  t.stalk = {foe, at:c.t + rnd(1, 45), end:c.t + K.stalk}; // they are watching, and nothing says so
};
const whoIs = foe => `${foe.n}, a level ${foe.lvl} ${G.t(G.RACES[foe.race].n).replace(/ \(.*/, '')} ${G.CLASSES[foe.cls].n}`;
G.road.engage = (c, foe, until) => { // a hunt both sides know about: yours, or a real player's
  if(c.fly){
    const deck=G.road.contestedDeck(c);
    if(!deck||!foe.pair||c.trip)return false;
    // Keep banked possessions at home. Only the usual road supplies and
    // equipment are at stake, even when boarding from the Travel panel.
    const home={bag:c.bag,gold:c.gold},bag={};
    supplies(c,bag);debitPack(c,bag);
    c.bag=bag;c.gold=0;
    G.road.roam(c,{op:'deckStop',id:deck.id});
    c.trip={deck,at:deck.leg.from,base:deck.leg.from,phase:'camp',from:c.t,end:c.t,
      since:c.t,home,start:{...bag},warm:0,wild:0,sup:K.supplies,kills:0};
  }
  const t = c.trip; if (!t) return false; delete t.enterField; closeField(t); t.hunted = {until, foe, seen:c.t, prey:duty(c).foe === 'hunt' ? 1 : 0}; t.stalk = t.cue = null; t.heat = c.t + 2 * H;
  if (t.hunted.prey) say(c, `You pick up the trail of ${whoIs(foe)}.`, 'pvp'); return true;
};
const strike = c => { const t = c.trip, {foe, faced} = t.stalk; t.stalk = t.cue = null; t.heat = c.t + 2 * H; t.hunted = {until:c.t, foe, seen:c.t, prey:0, faced:faced ? 1 : 0}; say(c, foe.back ? `${foe.n} is back, and attacks you.` : `${whoIs(foe)}, attacks you.`, 'pvp'); meet(c); };
G.road.spec = (c, foe = c.trip.hunted.foe) => { // everything the fight needs to know
  const t = c.trip, h = t.hunted || {until:c.t, prey:duty(c).foe === 'hunt'}, r = G.myRate(c), s = G.cur(c), side = (o, rate, x) => ({id:o.id || '', name:o.name || o.n, race:o.race, body:o.body, appearance:G.look(o), cls:o.cls, spec:o.spec || 0, lvl:o.lvl, hp:rate.hp, maxHp:rate.hp, rate, gear:o.eq || {}, bag:{}, ...x});
  return {seed:Math.floor(h.until * 7 + c.id.charCodeAt(0) * 131) >>> 0, skill:G.fights && G.fights.skill ? G.fights.skill(c.st.pk || 0, c.lvl) : 'away', kind:h.prey ? 'hunt' : 'ambush', first:h.prey ? 'me' : h.faced ? 'none' : 'foe', place:L[t.at].n, look:G.ZONE[L[t.at].z].look, hour:new Date(c.t * 1000).getHours(),
    me:side(c, {dps:r.dps, hps:r.hps, ehp:r.ehp, hp:r.hp}, {hp:c.hp == null ? s.hp : c.hp, res:c.mp, maxRes:s.mana, ...G.training(c), player:true, rotation:c.plan || null, bag:Object.fromEntries(Object.entries(c.bag).filter(([id]) => G.road.packable(c, id)))}), foe:side(foe, foe.rate, {player:!!foe.id, rotation:foe.plan || null})};
};
// Decides a fight nobody is playing. Replaced by the combat engine through G.fights.
G.road.auto = c => {
  const t = c.trip, h = t.hunted, o = duty(c), w = G.road.odds(c, h.foe), p = c.bag && Object.keys(c.bag).find(id => { const x = G.CONS[id]; return x && x.kind === 'potion' && x.t !== 'mp'; });
  const shy = !h.prey && (o.foe === 'avoid' || (o.foe === 'even' && w < .42)); if (shy && R() < .4 + Math.min(.2, G.cur(c).speed / 300)) return {result:'away', slip:1};
  if (G.fights && G.fights.auto) { const r = G.fights.auto(G.road.spec(c)); if (r) return {result:r.win ? 'win' : r.how === 'fled' ? 'away' : r.how === 'dropped' ? 'dropped' : 'dead', hp:r.hp, cd:r.cd, used:r.used}; }
  if (p) G.take(c, p, 1);
  if (R() < w) return {result:'win', hp:Math.round(G.cur(c).hp * rnd(.12, .7))}; return {result:shy && R() < .5 ? 'dropped' : 'dead'};
};
const meet = c => {
  const t = c.trip; delete t.enterField; closeField(t); t.phase = 'fight'; t.from = c.t; c.ph = c.F = null; if (c.act && c.act.t === 'inst') G.setAct(c, {t:'road'});
  if (G.road.judge && G.road.judge(c) !== false) return; G.road.settle(c, G.road.auto(c));
};
// Ends the fight that `hunted` led to. result: win | dead | dropped (left the haul and got away) | away
G.road.settle = (c, {result, by, hp, used, cd}) => {
  const t = c.trip; if (!t || !t.hunted) return null; const foe = by || t.hunted.foe, w = G.road.odds(c, foe); t.hunted = null; t.phase = L[t.at].k === 'wild' ? 'work' : 'camp'; c.ph = null; if (t.to != null && t.end > c.t) t.phase = 'walk'; else t.to = null;
  G.finishCooldowns(c,cd);
  if (used) for (const id in used) G.take(c, id, Math.min(used[id], c.bag[id] || 0));
  if (hp != null) c.hp = Math.max(1, hp); let out = null;
  if (result === 'win') {
    const h = honor(c, (70 + c.lvl * 2.2) * (1 + (1 - w))); c.st.pk = (c.st.pk || 0) + 1; t.won = (t.won || 0) + 1; t.warm += H;
    const war = G.road.warTick(c.t);
    G.road.push(c, L[t.at].z === war.region ? 2 : 1);
    say(c, `You killed ${foe.n}. +${h} Honor`, 'pvp');
    if (foe.sim) { const drop = G.road.fallen(foe); G.road.spoils(c, drop); if (foe.back) c.rivals = c.rivals.filter(r => r !== foe && r.n !== foe.n); }
    c.safe = Math.max(c.safe || 0, duty(c).foe === 'hunt' ? 0 : c.t + 1200);
  } else if (result === 'away') say(c, t.deck ? `You escaped ${foe.n} on deck.` : `You lost ${foe.n} among the trees.`, 'warn');
  else if (result === 'dropped') { const h = G.road.haul(c); out = {gold:c.gold, bag:c.bag, worn:[], pick:[]}; c.gold = 0; c.bag = {}; t.start = {}; delete t.finds; delete t.evidence; delete t.proofs; loseRelics(t); t.warm = 0; t.find = t.prize = null; c.safe = c.t + K.protect; if (foe.sim) remember(c, foe, out); say(c, `You dropped your bag to escape ${foe.n}. Lost`, 'bad', Math.round(h.worth)); }
  else { out = G.road.fall(c, {by:foe}); if (foe.sim) { const g = out.pick.length ? [out.pick.sort((a, b) => G.item(b).il * 9 + G.item(b).q * 40 - G.item(a).il * 9 - G.item(a).q * 40)[0]] : []; for (const id of g) G.road.takeWorn(c, id); out.worn.push(...g); out.pick = []; if (g.length) say(c, `${foe.n} took`, 'bad', 0, g[0]); remember(c, foe, out); } }
  if(t.deck){
    if(c.trip){
      merge(t.home.bag,c.bag);
      c.gold+=t.home.gold;c.bag=t.home.bag;c.trip=null;
      // A long duel can reach port. Start the onward connection there
      // instead of crediting a leg the winner never boarded.
      if(c.t>=t.deck.leg.end){
        const {to,manual}=c.fly;
        c.at=t.deck.leg.to;c.fly=null;
        if(c.at!==to)fly(c,to,manual);
        else{
          c.wake=c.t+K.rest;
          if(manual)G.setAct(c,null);
        }
      }
    }else c.fly=null; // fall() already restored the home inventory and inn.
    G.road.resume(c);
  }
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
  loseRelics(t);
  c.st.deaths++; c.last = {harvested:t.harvested, skipped:t.skipped, detour:t.detour, relicResults:t.relicResults, t:c.t, at:t.at, how:'death', by:name, foe:by ? 1 : 0, one, sec:c.t - t.since, wild:t.wild, gold:h.gold, items:h.items, worth:h.worth, worn:[...drop.worn], broke, kills:t.kills, xp:t.xp || 0};
  // Only the gatherer's own loss can inform a repeat. Never query who is nearby.
  const orders = duty(c);
  if (by && orders.again && orders.foe === 'avoid' && orders.place === t.at &&
      !t.home1 && t.to == null && G.road.isGather(orders.goal) && nodesAt(c,L[t.at],orders.goal)) {
    c.last.avoidGoal = orders.goal;
  }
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
// A failed recovery is another attempt at the same grave. Banking at an inn
// clears trip losses, but must never reset the guardian, its deadline or retry gate.
const beaten = c => (c.losses || 0) >= 2;
const hasLoot = g => g.gold > 0 || g.worn.length || Object.keys(g.bag).length;
const activeGrave = G.road.activeGrave = c => !!(c.grave && c.grave.until>c.t && hasLoot(c.grave));
const recoveryLevel = G.road.recoveryLevel = g => Math.max(g.lvl - 2, (g.failedAt || 0) + 1);
const autoRecover = c => {
  const g = c.grave, o = c.duty;
  return activeGrave(c) && !beaten(c) && o.again && G.road.mastery(c,L[g.at].z)?.on!==false &&
    (o.goal === 'quests' || o.place === g.at) && c.lvl >= recoveryLevel(g);
};
G.road.slain = (c, m) => {
  const t = c.trip, at = t.at, prior = c.grave;
  const retry = c.F?.grave && prior?.at === at;
  c.losses = (c.losses || 0) + 1;
  if (!G.risky(c, L[at].z)) return false;
  const d = G.road.fall(c, {mob:m});
  G.setAct(c, c.act);
  if (retry) {
    if (prior.until <= c.t) c.grave = null;
    else {
      prior.failedAt = c.lvl;
      prior.gold += d.gold;
      merge(prior.bag, d.bag);
      prior.worn.push(...d.worn);
    }
  } else if (hasLoot(d)) {
    c.grave = {at, by:m.n, type:m.type, lvl:Math.min(63,m.lvl + 1), gold:d.gold, bag:d.bag,
      worn:d.worn, one:d.one ? 1 : 0, t:c.t, until:c.t + K.graveFor};
  }
  return true;
};

// While rebuilding, use ordinary local creatures in their native level ranges.
// Never grant patrol mastery or invent XP for a grey creature.
const practiceMobs = (c,p) => {
  const max = Math.max(1,c.lvl-1), min = Math.max(1,c.lvl-3);
  return p.m.filter(m=>!m[5] && m[3]<=max && m[4]>=min)
    .map(m=>[m[0],m[1],m[2],Math.max(min,m[3]),Math.min(max,m[4])]);
};
const practice = (c,goal) => {
  const from = c.trip?.at ?? c.at, {T} = tree(c,from,true);
  let best = null;
  for (const p of L) {
    if (p.k!=='wild' || T[p.i]>=1e12 || (best && T[p.i]>=T[best.i]) ||
        !G.zoneOK(c,G.ZONE[p.z]) || G.road.mastery(c,p.z)?.on===false ||
        G.CONT[p.z]!==G.CONT[L[from].z] || (G.risky(c,p.z) && !G.risky(c,goal.z))) continue;
    if (practiceMobs(c,p).length) best=p;
  }
  return best;
};
const roadGoal = c => {
  if (autoRecover(c)) return L[c.grave.at];
  const goal = G.road.aim(c);
  if (!goal || c.duty.goal!=='quests' || c.lvl>=60) return goal;
  if (c.roadProgress?.level!==c.lvl) delete c.roadProgress;
  if (beaten(c) || c.roadProgress?.practice) {
    const w = c.roadProgress ||= {level:c.lvl};
    if (!L[w.stop] || G.road.mastery(c,L[w.stop].z)?.on===false)
      w.stop=practice(c,goal)?.i;
    if (w.stop!=null) return L[w.stop];
  }
  return goal;
};
// Count actual quest work, excluding travel, manual play and deliberate farms.
// A new level or new orders end the detour. Keep the watch across short trips.
const watchProgress = (c,t,used,kills,xp) => {
  if (c.lvl>=60 || c.duty?.goal!=='quests' || t.party || t.home1 || t.pin || t.roam ||
      t.enterField || t.reclaim!=null || t.go!=null || manual(c) || t.phase!=='work') return;
  if (c.roadProgress?.level!==c.lvl) delete c.roadProgress;
  const w = c.roadProgress ||= {level:c.lvl};
  if (xp>0) { w.seconds=0; w.kills=0; return; }
  w.seconds=(w.seconds||0)+used;
  w.kills=(w.kills||0)+kills;
  if (!w.practice && (w.seconds>=600 || w.kills>=12)) {
    w.practice=true;
    delete w.stop;
    t.look=0;
    say(c,'No experience gained. Looking for easier prey until the next level.','camp');
  }
};
const reclaim = c => { const g = c.grave; c.grave = null; c.gold += g.gold; for (const id in g.bag) G.give(c, id, g.bag[id], 1); for (const id of g.worn) { G.give(c, id, 1, 1); const u = G.upgrade(c, id); if (u && u.can && u.pct > 1) G.equip(c, id, u.p); } say(c, `You killed ${g.by} and got back everything you lost.`, 'good', g.gold); };

// ---------- creatures: what is ahead, and what goes wrong ----------
const busy = G.road.busy = c => !!(c.ph && c.ph.k === 'fight' && c.F && !c.F.over);
const crowd = G.road.crowd = p => p.busy ? 2 : p.lv && p.lv <= 6 ? 0 : 1;
// One word for a place, and nothing more exact than that
G.road.mood = (c, p) => { if (G.isInn(p)) return 'safe'; const k = crowd(p) + (G.risky(c, p.z) ? 1 + (G.depth(c, p) > K.deepAt * .5 ? 1 : 0) + (c.trip && c.trip.heat > c.t ? 1 : 0) : 0) + (p.lv > c.lvl + 1 ? 1 : 0); return k <= 1 ? 'quiet' : k <= 2 ? 'uneasy' : 'dangerous'; };
G.road.restAt = c => K.calm[duty(c).pace];
G.road.fleeSec = c => K.fleeSec / speed(c);
const plain = (c, z) => { for (let i = 0; i < 5; i++) { const m = G.meet(c, z, G.nextQuest(c, z)); if (!m.trait && !m.elite) return m; } const l = clamp(c.lvl - 1, 1, 60), m = pick(z.all.filter(m => !m[5])); return m ? G.newMob(m[1], m[2], l) : G.newMob('Wolf', 'Beast', l); };
const rollPull = (c, z) => { const m = G.meet(c, z, G.nextQuest(c, z)); if (m.trait || m.elite) return [m]; const [two, three] = K.pulls[duty(c).pace], k = K.crowd[crowd(L[c.trip.at])], x = c.st.kills < 3 ? 1 : R(), n = x < three * k ? 3 : x < (two + three) * k ? 2 : 1, a = [m], q = G.nextQuest(c, z);
  if (q && q.s.leader && G.huntPairs(c, z, q) && a.length < n + (n < 2) && q.s.need - G.huntProgress(c, z, q) >= 2) { const x = G.meet(c, z, q); if (!x.trait) a.push(x); }
  while (a.length < n) a.push(plain(c, z)); return a; };
// The next pull is decided while you walk up to it, so that it can be seen: c.trip.ahead.m
const lookAhead = (c, z) => { const t = c.trip; if (!t.ahead) t.ahead = {m:rollPull(c, z)}; return t.ahead; };
G.road.nextPull = (c, z) => { const a = lookAhead(c, z); c.trip.ahead = null; return a.m; };
const rested = c => { const t = c.trip; if (c.ph && c.ph.k === 'rest' && !c.ph.half && c.t - c.ph.from > 5) { c.ph.half = 1; t.streak = (t.streak || 0) >> 1; } };
const side = () => R() < .5 ? -1 : 1, foes = F => 1 + F.adds.length;
// Facing a creature's approach delays its first swing, whether it starts a fight or joins one.
const facedDelay = 1.5;
const cueIn = (F, k) => { F.next = k; F.cue = {end:F.t + K.cue, side:side()}; };
G.road.begin = (c, F) => { const t = c.trip; F.played = t.pick === 1 ? 1 : 0; t.pick = 0; F.first = R() < K.joinPull + K.noise * (F.played ? t.streak || 0 : 0) ? rnd(1, K.joinFrom) : 1e9; if (t.cue) { F.next = t.stalk && t.stalk.on ? 'foe' : 'none'; F.cue = {...t.cue, end:Math.max(.1, t.cue.end - c.t)}; t.cue = null; } };
// Runs after every moment of a creature fight: who joins, who runs for help, who was waiting for this, and when the plan has had enough.
G.road.during = (c, F, d) => {
  const t = c.trip, o = duty(c), z = G.ZONE[L[t.at].z];
  if (F.over) return; const s = t.stalk;
  if (F.cue) {
    if (F.t >= F.cue.end) { const k = F.next, q = F.cue; F.next = F.cue = null; if (k === 'mob' && foes(F) < K.maxFoes) G.joinFight(F, plain(c, z), q.faced ? facedDelay : 0); else if (k === 'foe' && s) { if (F.hp >= F.s.hp * K.stalkMin) { s.faced = q.faced; s.due = 1; F.over = 'foe'; return; } s.on = 0; } }
  } else if (foes(F) < K.maxFoes) {
    const p = K.joinSec * Math.max(0, Math.min(d, F.t - K.joinFrom)); if (F.t >= F.first) { F.first = 1e9; cueIn(F, 'mob'); } else if (R() < p) cueIn(F, 'mob');
    else if (s && F.hp >= F.s.hp * K.stalkMin && R() < d / 12) { s.on = 1; cueIn(F, 'foe'); }
    else if (G.live && R() < p + K.joinPull * d / 15) cueIn(F, 'none'); // it was nothing. Only somebody watching could be fooled
    else { const m = F.m; if (m.type === 'Humanoid' && !m.trait && m.hp > 0 && m.hp < m.max * .25) { if (m.ran == null) m.ran = R() < K.runner ? F.t : 0; else if (m.ran && !m.told && F.t - m.ran > 3) { m.told = 1; cueIn(F, 'mob'); } } }
  }
  const near = foes(F); if (!F.played && F.hp > 0 && (near > 2 ? F.t > 1 : F.hp < F.s.hp * (near > 1 ? K.fleeTwo : K.flee)[o.pace] && (near > 1 || F.m.hp > F.m.max * .18)) && !(F.tired > F.t)) run(F); else if (F.played && F.hp > 0 && F.hp < F.s.hp * K.flee[o.pace] * .7 && !(F.tired > F.t)) run(F); // you picked this one, so it holds on longer
};
const run = F => { F.tired = F.t + 5; if (R() >= K.escape) return false; F.over = 'fled'; F.hp = Math.max(1, F.hp * K.dazed); return true; };
// After a fight on the road, whoever fought it
G.road.after = (c, F) => {
  if (F.grave && F.over!=='win' && c.grave) c.grave.failedAt=c.lvl;
  const t = c.trip; if (!t) return; if (t.pairs && F.over === 'fled' && F.dead.length + F.adds.length) { delete t.pairs; say(c, 'Two at a time was too much. Back to hunting one at a time.', 'warn'); } t.streak = F.over === 'win' && F.played ? Math.min(K.streak, (t.streak || 0) + 1) : 0; if (F.over === 'fled' && t.phase === 'work' && !t.then && !(t.enterField && t.fieldPos) && R() < K.into) { const m = plain(c, G.ZONE[L[t.at].z]); t.ahead = {m:[m], late:1}; t.pick = 2; c.ph = {k:'travel', end:c.t + 3, tot:3}; say(c, `You ran from ${F.m.n} and straight into ${m.n}.`, 'warn'); return; } if (F.over === 'fled') say(c, `You got away from ${F.m.n}.`, 'warn');
  if (F.over === 'win' && F.next === 'mob') { t.ahead = {m:[plain(c, G.ZONE[L[t.at].z])], late:1}; t.pick = 2; const w = Math.max(.5, F.cue.end - F.t); c.ph = {k:'travel', end:c.t + w, tot:w}; } // it was already on its way
  else if (F.next === 'foe' && t.stalk) t.stalk.on = 0;
};
// The same coordinate system as the map, converted once from yards to metres.
// A change of local origin must never change the hero's physical position.
const origins=L.map(p=>({x:-p.y*.9144,z:-p.x*.9144-5,world:G.CONT[p.z]}));
// Local surveying coordinates in metres along and across each site axis.
// Cubic B-spline controls can double back along that axis. Only the two
// junction aprons are straight. Travel and projection use arc length below.
const bends={
  '0-3': [[110,0],[135,64],[238,80],[289,15],[276,-49],[383,-68],[453,34],[516,21],[536,0]],
  '0-305': [[71,0],[81,-22],[107,-21],[110,0]],
  // Goldenshire: round the western tooth, descend into the meadow south
  // of the tors, then turn north and hook back past the eastern gate.
  '1-2': [[38,0],[45,-31],[78,-37],[103,-16],[95,19],[122,34],
    [123,68],[174,77],[213,58],[225,29],[199,4],[227,-5],[253,-34],[271,0]],
  '1-3': [[56,0],[73,49],[152,83],[189,12],[255,23],[312,-61],[373,-42],[378,0]],
  '1-4': [[65,0],[97,-63],[168,-81],[230,39],[314,76],[370,45],[390,-29],[472,-48],[508,0]],
  '1-6': [[70,0],[109,65],[196,38],[225,-58],[294,-88],[380,-25],[394,24],[424,0]],
  '2-4': [[65,0],[95,-59],[180,-48],[196,37],[265,81],[343,47],[371,-18],[414,0]],
  '2-5': [[88,0],[99,58],[195,74],[243,12],[245,-71],[366,-105],[443,-47],
    [462,17],[541,86],[618,48],[645,0]],
  '3-6': [[60,0],[92,-63],[181,-47],[205,45],[272,67],[325,22],[394,-58],[449,0]],
  '4-5': [[89,0],[122,56],[209,62],[257,-40],[335,-45],[380,74],[450,102],
    [526,76],[548,-12],[643,-47],[695,0]]
};
for(const zone of Object.values(G.startingZones||{}))Object.assign(bends,zone.bends);
const paths=new Map();
G.road.path=(a,b)=>paths.get(a<b?a+'-'+b:b+'-'+a);
function makePath(from,to,x,z,bx,bz){
  const key=from+'-'+to,dx=bx-x,dz=bz-z,d=Math.hypot(dx,dz);
  const route={from,to,x,z,bx,bz,length:0,parts:[]};
  paths.set(key,route);
  function line(u,v){
    const length=Math.hypot(u-x,v-z);
    route.parts.push({x,z,bx:u,bz:v,start:route.length,length});
    route.length+=length;
    x=u;z=v;
  }
  if(bends[key]){
    const first=[from===0?55:23,0],last=[d-20,0];
    const knots=[first,first,first,...bends[key],last,last,last];
    const ax=x,az=z;
    function sample(along,across){
      line(ax+(dx*along-dz*across)/d,az+(dz*along+dx*across)/d);
    }
    sample(...first);
    for(let i=0;i+3<knots.length;i++){
      const [a,b,c,e]=knots.slice(i,i+4);
      // The derivative is a convex combination of the control edges.
      const span=(p,q)=>Math.hypot(q[0]-p[0],q[1]-p[1]);
      const count=Math.ceil(Math.max(span(a,b),span(b,c),span(c,e))/2);
      for(let j=1;j<=count;j++){
        const t=j/count,s=1-t;
        const A=s**3/6,B=(4-6*t*t+3*t**3)/6,C=(4-6*s*s+3*s**3)/6,D=t**3/6;
        sample(A*a[0]+B*b[0]+C*c[0]+D*e[0],A*a[1]+B*b[1]+C*c[1]+D*e[1]);
      }
    }
  }
  line(bx,bz);
  return route;
}
// Arc length is shared by both directions. Interpolate the heading at
// vertices so the walker doesn't snap as each short segment passes.
G.road.point=(a,b,u)=>{
  const path=G.road.path(a,b),reverse=a!==path.from,parts=path.parts;
  const s=clamp(reverse?1-u:u,0,1)*path.length;
  let lo=0,hi=parts.length;
  while(hi-lo>1){
    const m=(lo+hi)>>1;
    if(parts[m].start<=s)lo=m;else hi=m;
  }
  const p=parts[lo],t=(s-p.start)/(p.length||1);
  const q=parts[lo+(t<.5?-1:1)]||p,k=Math.abs(t-.5);
  const w=(reverse?-1:1)*(1-k)/(p.length||1),v=(reverse?-1:1)*k/(q.length||1);
  const yaw=Math.atan2((p.bx-p.x)*w+(q.bx-q.x)*v,(p.bz-p.z)*w+(q.bz-q.z)*v);
  return {x:p.x+(p.bx-p.x)*t,z:p.z+(p.bz-p.z)*t,yaw};
};
G.road.trace=(a,b,u,visit)=>{
  const path=G.road.path(a,b),forward=path.from===a;
  const s=(forward?u:1-u)*path.length,parts=path.parts;
  if(forward){
    for(const p of parts)if(p.start+p.length>s)visit(p.bx,p.bz);
  }else{
    for(let i=parts.length-1;i>=0;i--)if(parts[i].start<s)visit(parts[i].x,parts[i].z);
  }
};
const continents=new Map();
G.road.origin=id=>origins[id];
G.road.land=id=>continents.get(origins[id].world);
for(const p of L){
  const {world,x,z}=origins[p.i];
  if(!continents.has(world))continents.set(world,{sites:[],roads:[],routes:[],wild:[]});
  const land=continents.get(world),site={id:p.i,x,z:z+5};
  land.sites.push(site);
  if(p.k==='wild')land.wild.push(site);
  for(const [b,yd] of p.to)if(b>p.i && origins[b].world===world && yd<2600)
  {
    const route=makePath(p.i,b,x,z+5,origins[b].x,origins[b].z+5);
    land.routes.push(route);
    land.roads.push(...route.parts);
  }
}
G.road.onLand=(id,x,z)=>{
  const land=G.road.land(id);
  if(G.road.inChannel?.(land.channels,x,z))return false;
  if(land.sites.some(p=>(x-p.x)**2+(z-p.z)**2<=640**2))return true;
  return land.roads.some(p=>{
    const dx=p.bx-p.x,dz=p.bz-p.z;
    const u=clamp(((x-p.x)*dx+(z-p.z)*dz)/(dx*dx+dz*dz||1),0,1);
    return (x-p.x-u*dx)**2+(z-p.z-u*dz)**2<=330**2;
  });
};
// A road leg and a walking player share one frame of reference. The server
// samples its own clock. Only the renderer supplies an interpolated time.
G.road.walkPose=(c,time=c.t)=>{
  const t=c.trip;
  if(t?.phase!=='walk'||!(t.end>t.from))return null;
  const from=L[t.at],to=L[t.to],a=origins[t.at],b=origins[t.to];
  if(!from||!to||a.world!==b.world||t.at!==t.to&&!from.to.some(([i])=>i===t.to))return null;
  const r=t.approach,sec=r?.sec||0,elapsed=Math.max(0,time-t.from);
  const approach=elapsed<sec, duration=approach?sec:Math.max(.001,t.end-t.from-sec);
  const jx=r?.jx??0,jz=r?.jz??5;
  const x=approach?r.x:jx,z=approach?r.z:jz;
  const dx=(approach||r?.stop?jx:b.x-a.x)-x,dz=(approach||r?.stop?jz:5+b.z-a.z)-z;
  const f=approach?elapsed/sec:Math.min(1,(elapsed-sec)/duration);
  const fraction=approach?0:(r?.u||0)+(1-(r?.u||0))*f;
  const edge=approach?r.returnTo:t.to,path=!r?.stop&&edge!=null&&G.road.path(t.at,edge);
  if(path){
    const progress=approach?r.returnU*(1-f):fraction;
    const p=G.road.point(t.at,edge,progress);
    // Old saves may have joined the former straight road. Fade any offset
    // from the saved approach continuously over the remaining journey.
    const start=approach?r.returnU:r?.u;
    const join=start!=null?G.road.point(t.at,edge,start):null;
    return {at:t.at,edge,progress,x:p.x-a.x+(join?(a.x+x-join.x)*(1-f):0),
      z:p.z-a.z+(join?(a.z+z-join.z)*(1-f):0),yaw:p.yaw+(approach?Math.PI:0),
      speed:path.length*(approach?r.returnU:1-(start||0))/duration,
      moving:true,zone:(progress>=.5?L[edge]:from).z};
  }
  return {at:t.at,x:x+dx*f,z:z+dz*f,yaw:Math.atan2(dx,dz),speed:Math.hypot(dx,dz)/duration,
    moving:true,zone:(fraction>=.5?to:from).z};
};
G.road.watchRoad=c=>{
  const t=c?.trip;
  return !!(t?.phase==='walk'&&c.act?.t==='road'&& !t.party&&!t.lift&&!c.fly&&
    !t.hunted&&!t.cue&&!t.pick&&!t.then&&!t.find&&!t.pull&&!busy(c)&&
    c.ph?.k!=='ghost'&&c.ph?.k!=='rest'&&!(c.owed>c.t)&&
    (c.duty?.goal==='quests'||c.duty?.goal==='hunt')&&G.road.walkPose(c)&&
    (t.at===t.to||L[t.at].to.some(([i,d])=>i===t.to&&d<2600)));
};
G.road.canSteer=c=>{
  const t=c?.trip;
  return G.road.watchRoad(c)&&!t.home1&&c.t<t.end&&
    (t.approach?.stop||t.at!==t.to&&c.t-t.from>=(t.approach?.sec||0))&&G.road.land(t.at).wild.length>0;
};
// Both shores of the neutral ferry use the atlas. Face the slip away
// from through roads. Local +u points from the inn towards the water.
const wharves=new Map([164,77].map(id=>{
  const o=origins[id],side=id===164?-1:1;
  return [o.world,{id,side,x:o.x,z:o.z+10,to:id===164?77:164}];
}));
G.road.wharf=id=>wharves.get(origins[id]?.world);
// A chart ends in open water. Each direction traverses exactly the same
// two approaches, with the change of atlas beyond the visible coastline.
const ports=new Map();
for(const [id,x,z,dx,dz] of [
  [164,-14.6,10,-1,0],[77,14.6,10,.924,.383],
  [108,-45,5,-1,0],[65,-74,5,-1,0],[16,78,5,1,0],
  [23,0,86,0,1],[0,0,-98,0,-1]
]){
  const o=origins[id],land=G.road.land(id),pier=id===164||id===77;
  const points=[{x,z,d:0}];
  // Turn out of the two walkable slips before opening onto the estuary.
  if(pier)for(let i=1;i<=12;i++){
    const a=i*Math.acos(-dz)/12;
    points.push({x:x+Math.sign(dx)*32*(1-Math.cos(a)),z:z-32*Math.sin(a)});
  }
  const last=points.at(-1);
  points.push({x:last.x+dx*905,z:last.z+dz*905});
  land.channels??=[];
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],length=Math.hypot(b.x-a.x,b.z-a.z);
    a.yaw=Math.atan2(b.x-a.x,b.z-a.z);
    b.d=a.d+length;
    const width=pier&&i<points.length-1?(i<4?3:7):9,flare=i===points.length-1 ? .105 : 0;
    const reach=width+length*flare;
    land.channels.push({x:o.x+a.x,z:o.z+a.z,dx:b.x-a.x,dz:b.z-a.z,length,width,flare,
      left:o.x+Math.min(a.x,b.x)-reach,right:o.x+Math.max(a.x,b.x)+reach,
      top:o.z+Math.min(a.z,b.z)-reach,bottom:o.z+Math.max(a.z,b.z)+reach});
  }
  ports.set(id,points);
}
G.road.inChannel=(channels,x,z,pad=0)=>{
  if(!channels)return false;
  for(const s of channels){
    if(x<s.left-pad||x>s.right+pad||z<s.top-pad||z>s.bottom+pad)continue;
    const a=x-s.x,b=z-s.z,u=clamp((a*s.dx+b*s.dz)/(s.length*s.length),0,1);
    if((a-s.dx*u)**2+(b-s.dz*u)**2<(s.width+s.flare*u*s.length+pad)**2)return true;
  }
  return false;
};
const towers={23:[900,0],29:[920,0],42:[-1340,-1340],176:[920,0],223:[920,0]};
G.road.vesselPose=(leg,time)=>{
  const u=clamp((time-leg.t0)/(leg.end-leg.t0),0,1),arrival=u>=.5;
  const at=arrival?leg.to:leg.from,frac=2*Math.min(u,1-u),flip=arrival?Math.PI:0;
  const common={air:true,vessel:leg.kind,at,progress:u,waiting:time<leg.board};
  if(leg.kind==='zeppelin'){
    const [dx,dz]=towers[at]||[900,0];
    return {...common,x:dx*frac,z:5+dz*frac,yaw:Math.atan2(dx,dz)+flip};
  }
  const points=ports.get(at);
  if(!points)return {...common,x:0,z:5,yaw:flip};
  // Ease out through the harbor before reaching cruising speed.
  const d=points.at(-1).d*frac*(.12+.88*frac*(2-frac));
  let i=1;
  while(i<points.length-1&&points[i].d<d)i++;
  const a=points[i-1],b=points[i],v=(d-a.d)/(b.d-a.d);
  const yaw=a.yaw+((b.yaw??a.yaw)-a.yaw)*v;
  return {...common,x:a.x+(b.x-a.x)*v,z:a.z+(b.z-a.z)*v,yaw:yaw+flip};
};
G.road.travelPose=(c,time=c.t)=>{
  const leg=G.road.transit(c);
  return leg&&leg.kind!=='flight'?G.road.vesselPose(leg,time):G.road.flightPose(c,time);
};
G.road.pier=(c,pos=c.trip?.roam)=>{
  if(!pos)return null;
  const o=origins[c.trip.at],w=wharves.get(o.world);
  if(!w)return null;
  const x=w.x+10*w.side-o.x,z=w.z-o.z,d=Math.hypot(pos.x-x,pos.z-z);
  if(d>65)return null;
  return {...w,x,z,d,...G.road.ferry(w,c.t)};
};
G.road.ferry=(w,time)=>{
  const leg=departure({from:w.id,to:w.to,kind:'boat',sec:100},time);
  return {leg,docked:time>=leg.board};
};
G.road.dryStep=(id,a,b,x,z)=>{
  if(G.hollows&&!G.hollows.step(id,a,b,x,z))return false;
  const o=origins[id],w=wharves.get(o.world);
  if(G.startWater&&!G.startWater.clear(o.world,o.x+a,o.z+b,o.x+x,o.z+z))return false;
  if(G.road.inChannel(G.road.land(id).channels,o.x+x,o.z+z))return false;
  if(!w)return true;
  const u=(o.x+x-w.x)*w.side,v=o.z+z-w.z;
  if(u<0||u>32||v< -44||v>18)return true;
  // Test the whole movement against the open water, including diagonal
  // steps around the head of the pier. Allow old saves in the slip out.
  const wet=(i,j)=>i>5&&i<26&&j> -38&&j<12&&(i>11||Math.abs(j)>1.8);
  const du=(x-a)*w.side,dv=z-b;
  if(wet(u-du,v-dv))return true;
  const cuts=[0,1];
  if(du)for(const edge of [5,11,26])cuts.push(1+(edge-u)/du);
  if(dv)for(const edge of [-38,-1.8,1.8,12])cuts.push(1+(edge-v)/dv);
  cuts.sort((a,b)=>a-b);
  for(let i=1;i<cuts.length;i++){
    const t=(cuts[i-1]+cuts[i])/2;
    if(t>=0&&t<=1&&wet(u-du*t,v-dv*t))return false;
  }
  return true;
};
function nearestField(land,wx,wz){
  let nearest,dist=Infinity;
  for(const p of land.wild){
    const d=(wx-p.x)**2+(wz-p.z)**2;
    if(d<dist){nearest=p.id;dist=d;}
  }
  return nearest;
}
const crossGround=(c,r,x,z)=>{
  const t=c.trip,o=origins[t.at],wx=o.x+x,wz=o.z+z;
  if(G.hollows?.level(t.at,r.x)){r.x=x;r.z=z;return '';}
  if(!G.road.onLand(t.at,wx,wz))return 'You have reached the shore.';
  const nearest=nearestField(G.road.land(t.at),wx,wz);
  if(nearest!==t.at){
    G.forfeitTrial(c);
    t.at=t.go=nearest;t.pin=1;
    c.only=local(c,L[nearest]);
    t.ahead=null;
    lookAhead(c,G.ZONE[L[nearest].z]);
    delete r.scouted;
    x=wx-origins[nearest].x;z=wz-origins[nearest].z;
  }
  r.x=x;r.z=z;
  return '';
};

// A clearing is a local view of this expedition stop. It is not another
// encounter table. Only the ordinary Road advances time, awards loot or
// changes the world location. Never include hidden stalkers in these checks.
// Stable across saves and clients, without consuming the combat RNG.
const fieldPoints = L.map(({i}) => {
  const side = i % 2 ? -1 : 1;
  return Object.freeze([
    Object.freeze({kind:'quarry', x:side*(6+(i*3)%5), z:-3-(i*2)%7}),
    Object.freeze({kind:'sign', x:0, z:-12-(i+3)%6}),
    Object.freeze({kind:'scout', x:-side*(6+(i*2)%5), z:-3-(i*6)%7})
  ]);
});
G.road.roamPoints = c => fieldPoints[c.trip?.at] || [];
const freeField = c => {
  const t = c.trip;
  return !!(t && c.act?.t === 'road' && t.phase === 'work' && L[t.at]?.k === 'wild' &&
    (c.duty?.goal === 'quests' || c.duty?.goal === 'hunt') && t.ahead?.m?.length &&
    c.ph?.k !== 'ghost' && !(c.owed > c.t) && !t.party && !t.home1 && !t.then && !t.hunted && !t.cue && !t.find && !t.pull && !t.pick && !busy(c));
};
G.road.canRoam = c => freeField(c) && !c.trip.roam;
// Switching controls or meeting an ambusher does not move a hero.
// Keep the same position and distance budget until the next road leg.
const closeField = t => {
  if (t.roam) {delete t.roam.harvest;t.fieldPos = t.roam;}
  delete t.roam;
};
const openField = c => {
  const t = c.trip;
  if(t.fieldPack){
    t.ahead=t.fieldPack;
    delete t.fieldPack;
  }
  t.roam = t.fieldPos || {x:0,z:5,moved:c.t,reserve:1.5};
  delete t.fieldPos;
};
// A shared population generated from absolute atlas cells. The cache holds
// only terrain data. Ownership, death and respawn are resolved separately.
const cells=new Map(),spacing=26;
const detection=m=>m.trait?7:m.elite?6.5:m.type==='Humanoid'?5.5:4.5;
const resident=(land,world,i,j)=>{
  // Coordinates fit inside +/-8192 cells on every continent.
  const id=1001+((world*16384+i+8192)*16384+j+8192);
  if(cells.has(id))return cells.get(id);
  let seed=(Math.imul(i,73856093)^Math.imul(j,19349663)^Math.imul(world+1,83492791))>>>0;
  const roll=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const x=(i+.2+.6*roll())*spacing,z=(j+.2+.6*roll())*spacing;
  let result=null,nearest,dist=Infinity;
  const H=G.hollows;
  const flooded=H?.nearMouth?.(world,x,z,13)||G.startWater?.wet(world,x,z,5)||H&&world===H.origin.world&&H.wet(x-H.origin.x,z-H.origin.z,5);
  if(!flooded&&!G.cities?.at(land.sites[0].id,x,z,60)&&!land.sites.some(p=>(x-p.x)**2+(z-p.z)**2<(G.isInn(L[p.id])?25:23)**2)){
    for(const p of land.wild){
      const d=(x-p.x)**2+(z-p.z)**2;
      if(d<dist){nearest=p.id;dist=d;}
    }
    if(nearest!=null && G.road.onLand(nearest,x,z)){
      // Keep the entire stride inside this cell, dry ground and outside
      // inn courtyards, landmarks and the clear centerline of roads.
      let reach=Math.min(4.6,640-Math.sqrt(dist));
      for(const p of land.sites)reach=Math.min(reach,Math.hypot(x-p.x,z-p.z)-(G.isInn(L[p.id])?25:23));
      const p=L[nearest],pool=p.m.filter(m=>!m[5]);
      const [,n,type,lo,hi]=pool[Math.floor(roll()*pool.length)];
      const lvl=lo+Math.floor(roll()*(hi-lo+1)),radius=detection({type});
      // A road is a reliable line through the wilderness. Creatures can
      // stand close to the verge without covering the center of the path.
      if(!land.roads.some(r=>{
        const margin=radius+1+Math.max(0,reach);
        if(x<Math.min(r.x,r.bx)-margin||x>Math.max(r.x,r.bx)+margin||
           z<Math.min(r.z,r.bz)-margin||z>Math.max(r.z,r.bz)+margin)return false;
        const dx=r.bx-r.x,dz=r.bz-r.z;
        const u=clamp(((x-r.x)*dx+(z-r.z)*dz)/(dx*dx+dz*dz||1),0,1);
        const gap=Math.hypot(x-r.x-u*dx,z-r.z-u*dz)-radius-1;
        reach=Math.min(reach,gap);
        return gap<0;
      })){
        const angle=roll()*Math.PI*2;
        reach=Math.max(0,reach-.01);
        if(G.terrain?.footing(nearest,x,z,angle,reach)!==false)
          result={id,x,z,n,type,lvl,radius,reach,angle,phase:roll()};
      }
    }
  }
  if(cells.size>=8192)cells.delete(cells.keys().next().value);
  cells.set(id,result);
  return result;
};
// Sample a deterministic walk, pause, turn and return. No global tick,
// per-creature writes, random draws or dependence on who loaded the area.
function patrol(p,time){
  const {reach,angle,phase,...site}=p;
  const r=reach<.65?0:reach,walk=2*r/1.25,half=walk+2.5+phase*2;
  const t=((time||0)+phase*2*half)%(2*half),back=t>=half,u=back?t-half:t;
  const moving=u<walk,offset=(back?-1:1)*(moving?1.25*u-r:r);
  return {...site,x:p.x+offset*Math.sin(angle),z:p.z+offset*Math.cos(angle),
    yaw:angle+(back?Math.PI:0),moving,speed:moving?1.25:0};
}
G.road.residents=(c,range=65,pose=c.trip?.roam||c.trip?.fieldPos,time=c.t)=>{
  const at=pose?.air?pose.at:c.trip?.at;
  if(!pose||at==null)return [];
  const level=G.hollows?.level(at,pose.x);
  if(level)return G.hollows.residents(level,pose,range);
  const o=origins[at],land=G.road.land(at),wx=o.x+pose.x,wz=o.z+pose.z,out=[];
  for(let i=Math.floor((wx-range)/spacing);i<=Math.floor((wx+range)/spacing);i++)
    for(let j=Math.floor((wz-range)/spacing);j<=Math.floor((wz+range)/spacing);j++){
      const home=resident(land,o.world,i,j);
      if(!home||(wx-home.x)**2+(wz-home.z)**2>(range+5)**2)continue;
      const p=patrol(home,time);
      if(p && (wx-p.x)**2+(wz-p.z)**2<=range*range)out.push({...p,x:p.x-o.x,z:p.z-o.z});
    }
  return out;
};
G.road.neighbors=(c,pose,time=c.t)=>{
  const t=c.trip,out=[];
  for(const site of G.road.residents(c,65,pose,time)){
    if(t?.respawns?.[site.id]>c.t || t?.pull?.field?.spawn===site.id)continue;
    const status=c._residents?.[site.id];
    if(!status)out.push(site);
    else if(status.battle)out.push({...site,battle:status.battle});
  }
  return out;
};
// Pack members share attention. Test the whole motion segment so a grazing
// crossing between two accepted samples cannot slip through unseen.
G.road.visiblePack=c=>{
  const t=c.trip,until=t?.respawns?.[t.at];
  if(until>c.t)return {m:[],returns:until*1000};
  return t?.roam?t.ahead||{m:[]}:c._primary||t?.fieldPack||t?.ahead||{m:[]};
};
G.road.senses=(c,pack=G.road.visiblePack(c).m)=>{
  const point=G.road.roamPoints(c).find(p=>p.kind==='quarry');
  if(!point)return [];
  return pack.map((m,i)=>({
    x:point.x+(i%2?-1:1)*Math.ceil(i/2)*1.3,z:point.z-i*.42,
    radius:detection(m)
  }));
};
// Parameter of the first intersection with a detection circle. A move can
// cross both sides of it within one sample (especially a charge).
const firstContact=(p,x,z,dx,dz)=>{
  const ux=p.x-x,uz=p.z-z,len=dx*dx+dz*dz;
  if(!len)return ux*ux+uz*uz<=p.radius*p.radius?0:Infinity;
  const along=(ux*dx+uz*dz)/len;
  const inside=p.radius*p.radius-(ux-along*dx)**2-(uz-along*dz)**2;
  if(inside<0)return Infinity;
  const half=Math.sqrt(inside/len),hit=Math.max(0,along-half);
  return along+half<0||hit>1?Infinity:hit;
};
const notice=(c,x,z)=>{
  const t=c.trip,r=t.roam,realm=G.road.wildlife;
  const pack=realm?realm.view(c):G.road.visiblePack(c);
  const dx=r.x-x,dz=r.z-z;
  let entry=Infinity,site=null;
  const withdrawing=[];
  function inspect(p,extra){
    const hit=firstContact(p,x,z,dx,dz);
    if(hit===Infinity)return;
    const id=extra?.id||'primary';
    if(id===r.withdrew||r.evaded?.includes(id)){withdrawing.push(id);return;}
    if(hit<entry){entry=hit;site=extra;}
  }
  for(const p of G.road.senses(c,pack?.m||[]))inspect(p,null);
  for(const p of G.road.residents(c,12)){
    if(t.respawns?.[p.id]>c.t || realm&&firstContact(p,x,z,dx,dz)!==Infinity&&realm.status(c,p.id))continue;
    inspect(p,p);
  }
  delete r.withdrew;
  if(withdrawing.length)r.evaded=withdrawing;else delete r.evaded;
  if(entry===Infinity)return;
  r.x=x+dx*entry;r.z=z+dz*entry;
  beginField(c,site,pack,withdrawing);
};
function beginField(c,site,pack,withdrawing,opening,index=0){
  const t=c.trip,r=t.roam,realm=G.road.wildlife;
  if(site){
    t.fieldPack=t.ahead;
    if(realm)realm.engage(c,site);
    else t.ahead={m:[G.newMob(site.n,site.type,site.lvl)]};
  }else if(realm)realm.claim(c,pack.spawn);
  r.evaded=[...withdrawing,site?.id||'primary'];
  closeField(t);
  t.go=t.at;t.pin=1;t.enterField=1;
  return G.road.attack(c,undefined,{at:t.at,x:r.x,z:r.z,...site&&{spawn:site.id}},site,opening,index);
}
// Only a spawn identifier and a choice of attack cross the wire. Rebuild the
// target, gear, range and resources from the current expedition at cast time.
G.road.fieldTarget=(c,id,index=0)=>{
  const X=G.road,t=c.trip,r=t?.roam,realm=X.wildlife;
  if(!r||!Number.isSafeInteger(index)||index<0)return;
  let mob,point,site,pack;
  if(id==='primary'){
    pack=realm?realm.view(c):X.visiblePack(c);
    mob=pack?.m?.[index];
    if(!mob)return;
    point=X.senses(c,pack.m)[index];
  }else{
    if(!Number.isSafeInteger(id)||id<=1000||index!==0||t.respawns?.[id]>c.t)return;
    site=X.residents(c,40).find(p=>p.id===id);
    if(!site||c._residents?.[id]||realm?.status(c,id))return;
    mob=point=site;
  }
  const distance=Math.hypot((point.x-r.x)/.9144,(point.z-r.z)/.9144);
  if(distance>44)return;
  const s=G.cur(c),res=s.mana?clamp((c.mp??s.mana)/s.mana,0,1)*100:100;
  const training=G.training(c),spec=c.cls==='druid'?[0,1,1,2][c.spec]:c.spec;
  const options=partyCombat().openingOptions(c.cls,spec||0,res,training.tal,c.lvl,training.cd);
  const weapon=c.eq.rg&&G.item(c.eq.rg);
  if(['bow','gun','wand'].includes(weapon?.wt))options.push({ability:'weapon',min:8,max:38});
  const ready=options.find(a=>distance>=a.min&&distance<=a.max);
  return {mob,point,pack,site,distance,ready,options,token:pack?.spawn||id};
};
// Patrols notice a player who stops beside their route. After combat the
// player must move again before another idle contact can be triggered.
G.road.patrolContact=c=>{
  const r=c.trip?.roam;
  if(!r||r.recovering||!freeField(c))return false;
  if(!G.road.residents(c,7).some(m=>Math.hypot(m.x-r.x,m.z-r.z)<=m.radius))return false;
  notice(c,r.x,r.z);
  return !c.trip?.roam;
};
G.road.roam = (c, a) => {
  const invalid = 'Invalid exploration request.';
  if (!a || typeof a !== 'object' || Array.isArray(a)) return invalid;
  const {op,x,z,place} = a, t = c.trip, r = t?.roam;
  if(t?.deck)return 'Finish the encounter first.';
  if(op==='jump')return Object.keys(a).length===1?jump(c):invalid;
  if(op==='deck')return stepDeck(c,a);
  if(op==='deckStop'&&Object.keys(a).length===2){
    const run=G.road.crossing(c);
    if(!run||run.id!==a.id)return 'Board this crossing first.';
    const {x,z,yaw}=G.road.deckPosition(c);
    c.fly.deck={id:run.id,x,z,yaw,start:c.t,end:c.t,toX:x,toZ:z};
    return '';
  }
  if(op==='disembark'&&Object.keys(a).length===1){
    const leg=G.road.transit(c);
    if(!leg?.vessel||c.t>=leg.t0||!c.fly.manual)return 'Wait until the next stop.';
    c.at=leg.from;c.fly=null;G.setAct(c,null);G.road.resume(c);
    return '';
  }
  if(op==='firstFire'&&Object.keys(a).length===1)return G.road.firstFire(c);
  if(op==='trail'){
    if(Object.keys(a).length!==2||!G.road.parked(c)||c.act||c.spoils||c.owed>c.t||
       (!G.road.localTrail(c).some(p=>p.i===place)&&!G.road.storyTrail(c,place))||!route(c,c.at,place,true))return 'Choose a local trail at the inn.';
    const why=G.road.start(c,{to:place,orders:{goal:'quests',again:0}});
    if(!why){c.trip.pin=1;c.trip.enterField=1;}
    return why;
  }
  if(op==='harvest'){
    if(Object.keys(a).length!==2||typeof a.id!=='string'||!r||!freeField(c))return invalid;
    return G.road.harvest(c,a);
  }
  if(op==='shoot'){
    if(Object.keys(a).length!==5||!r||!freeField(c))return invalid;
    const v=G.road.fieldTarget(c,a.id,a.index);
    if(!v||a.token!==v.token)return 'That creature is no longer here.';
    if(!v.ready||v.ready.ability!==a.ability)return 'No clear shot from here.';
    return beginField(c,v.site,v.pack,r.evaded||[],{ability:v.ready.ability},a.index);
  }
  if (Object.keys(a).length !== (op === 'move' ? (Object.hasOwn(a,'yaw')?4:3) : op === 'travel' || op === 'inn' ? 2 : 1)) return invalid;
  if(op==='first'){
    if(!G.road.parked(c)||c.act||c.spoils||c.owed>c.t)return 'Finish your current activity first.';
    const goal=G.road.aim(c);
    if(!G.road.firstRide(c,goal))return 'Choose your next expedition at the inn.';
    const why=G.road.start(c,{to:goal.i});
    if(!why)c.trip.enterField=1;
    return why;
  }
  if(op==='steer'||op==='enter'&&t?.approach?.stop){
    if(!G.road.canSteer(c))return 'Wait for a quiet stretch of road.';
    const {at,x,z,yaw}=G.road.walkPose(c),o=origins[at];
    if(!G.road.onLand(at,o.x+x,o.z+z))return 'Stay on the road here.';
    Object.assign(t,{go:at,pin:1,phase:'work',to:null,from:c.t,end:c.t});
    const joining=t.approach?.stop&&t.approach;
    delete t.approach;delete t.enterField;delete t.gather;
    openField(c);
    const feet=t.roam;feet.yaw=yaw;
    if(joining){feet.reserve=joining.reserve;feet.moved=c.t;}
    crossGround(c,feet,x,z);
    if(at===t.at){
      c.only=local(c,L[at]);
      lookAhead(c,G.ZONE[L[at].z]);
    }
    notice(c,feet.x,feet.z);
    return '';
  }
  if(op==='service'){
    const here=G.cities?.local(c);
    if(!here?.door||!freeField(c)||!G.welcome(c,L[here.town.id])||r.harvest)
      return 'Approach a friendly service entrance first.';
    arrive(c,here.town.id,'walk');
    c.cityDoor={id:here.town.id,i:here.door.i};
    return '';
  }
  if(op==='board'){
    const p=G.road.pier(c);
    if(!p||p.d>1.45||!p.docked||!freeField(c)||c.spoils||c.grief>c.t||r.harvest)
      return 'Wait at the end of the pier for the ferry.';
    // Same settlement as entering the adjacent friendly inn. No client
    // chooses a port, departure or destination, and the clock cannot roll.
    arrive(c,p.id,'walk');
    return fly(c,p.to,true);
  }
  if(op==='depart'){
    if(!G.road.parked(c)||c.act||c.spoils||c.owed>c.t)return 'Finish your current activity first.';
    const start=origins[c.at],land=G.road.land(c.at);
    const dist=p=>(start.x-p.x)**2+(start.z+5-p.z)**2;
    const site=land.wild.reduce((a,b)=>dist(a)<=dist(b)?a:b);
    const exit=c.cityDoor?.id===c.at&&G.cities?.towns.find(v=>v.id===c.at)?.doors[c.cityDoor.i];
    const why=G.road.start(c,{orders:{goal:'quests',again:0}});
    if(why)return why;
    Object.assign(c.trip,{at:site.id,go:site.id,pin:1,phase:'work'});
    c.only=local(c,L[site.id]);
    lookAhead(c,G.ZONE[L[site.id].z]);
    openField(c);
    Object.assign(c.trip.roam,{x:start.x-site.x,z:start.z-site.z+10});
    if(G.PLACE[c.at].k==='city')c.trip.roam.z+=5;
    if(exit)Object.assign(c.trip.roam,{x:start.x-site.x+exit.x,z:start.z-site.z+10+exit.z});
    const pier=G.road.pier(c);
    if(pier?.id===c.at)Object.assign(c.trip.roam,{yaw:pier.side*Math.PI/2,z:pier.z});
    return '';
  }
  if(op==='passage'&&Object.keys(a).length===1&&r&&freeField(c))return G.hollows.use(c);
  if (op === 'leave' && r) {
    if(G.hollows?.level(t.at,r.x))return 'Follow the lanterns to the surface.';
    const join=G.road.nearestRoad(t.at,r);
    if(join.sec>.1){
      if(!freeField(c))return 'Wait for a quiet moment to return.';
      const ahead=t.ahead;
      join.reserve=r.reserve;
      leg(c,{to:t.at,sec:0},join);
      t.ahead=ahead;t.go=t.at;
    }else closeField(t);
    return '';
  }
  if (!freeField(c)) return 'Wait for a quiet moment in the wild.';
  if (op === 'enter' && !r) { openField(c); return ''; }
  if (!r) return 'Start exploring first.';
  if (op === 'move') {
    if (!Number.isFinite(x) || !Number.isFinite(z))
      return 'Invalid ground position.';
    // A bounded distance budget absorbs packet bunching without granting
    // extra metres on every request or storing up speed while offline.
    const distance = Math.hypot(x-r.x,z-r.z);
    const budget = Math.min(5, r.reserve + 5 * Math.max(0,c.t-r.moved));
    if(Object.hasOwn(a,'yaw')&&(!Number.isFinite(a.yaw)||Math.abs(a.yaw)>Math.PI))return invalid;
    if (!distance){if(a.yaw!=null)r.yaw=a.yaw;return '';}
    if (distance > budget + 0.00001) return 'You cannot move that far yet.';
    if(G.cities&&!G.cities.step(t.at,r.x,r.z,x,z))return 'Follow the street around the building.';
    if(!G.road.dryStep(t.at,r.x,r.z,x,z))return G.hollows?.level(t.at,r.x)?'Follow the tunnel.':'Stay on the bank or pier.';
    const oldX=r.x,oldZ=r.z,at=t.at;
    const why=crossGround(c,r,x,z);
    if(why)return why;
    if(a.yaw!=null)r.yaw=a.yaw;
    delete r.harvest;delete r.recovering;
    Object.assign(r,{moved:c.t,reserve:Math.max(0,budget-distance)});
    if(at!==t.at){
      delete r.withdrew;
      if(r.evaded)r.evaded=r.evaded.filter(id=>id!=='primary');
    }
    notice(c,oldX+origins[at].x-origins[t.at].x,oldZ+origins[at].z-origins[t.at].z);
    return '';
  }
  const near = kind => G.road.roamPoints(c).some(p => p.kind === kind && Math.hypot(p.x-r.x,p.z-r.z) <= 3);
  if (op === 'scout') {
    if (!near('scout')) return 'Move closer to the lookout.';
    r.scouted = true;
    G.discover?.(c,G.ZONE[L[t.at].z],null,true);
    return '';
  }
  if (op === 'inn') {
    const p=Number.isSafeInteger(place)&&L[place],o=origins[t.at],dest=origins[place];
    if(!p||!G.welcome(c,p)||o.world!==dest.world||Math.hypot(o.x+r.x-dest.x,o.z+r.z-dest.z-5)>5)
      return 'Walk up to a friendly inn first.';
    arrive(c,place,'walk');
    return '';
  }
  if (op === 'travel') {
    if (!near('sign')) return 'Approach the signpost first.';
    const p = Number.isSafeInteger(place) && L[place];
    if (!p || !(p.k === 'wild' || G.welcome(c,p)) || !L[t.at].to.some(([i]) => i === place))
      return 'That road does not lead there.';
    const why = G.road.go(c,place);
    if (!why && p.k === 'wild') { t.pin = 1; t.enterField = 1; }
    return why;
  }
  return invalid;
};

// What the player can do about it
const calmAt = c => c.trip?.roam ? 'Return to the road or approach the quarry.' : !c.trip ? 'You are not on the road.' : c.trip.phase !== 'work' || c.act?.t !== 'road' || busy(c) || !c.trip.ahead ? 'There is nothing in front of you right now.' : '';
G.road.skip = c => {
  if (c.trip?.party) return 'Return to the inn to change the route.'; const e = calmAt(c); if (e) return e; rested(c);
  const t=c.trip;
  t.bypass={end:c.t+6,name:t.ahead.m[0].n};
  t.ahead=null;
  if(c.ph?.k!=='rest')c.ph={k:'travel',end:c.t+6,tot:6};
  return '';
};
G.road.more = c => {
  if (c.trip?.party) return 'Return to the inn to change the route.'; const e = calmAt(c), a = !e && c.trip.ahead; if (e) return e; if (a.m.length >= K.maxFoes) return 'Five is already too many.'; if (a.m[0].trait) return 'This one fights alone.'; a.m.push(plain(c, G.ZONE[L[c.trip.at].z])); if (c.ph?.k !== 'rest') { const end = Math.max(c.ph ? c.ph.end : 0, c.t + 5); c.ph = {k:'travel', end, tot:end - c.t}; } return ''; };
G.road.flee = c => { if (!c.trip || !busy(c)) return 'You are not fighting.'; if (c.F.tired > c.F.t) return 'They are too close. Try again in a moment.'; return run(c.F) ? '' : 'They cut you off.'; };
// Road warnings use the expedition clock. In a fight, elapsed time also includes
// the fraction already advanced toward the next combat event.
const pendingCue = (c, F) => {
  const q = F ? F.cue : c.trip?.cue;
  return q && !q.faced && q.end > (F ? F.t : c.t) + (c.carry || 0) ? q : null;
};
G.road.cue = c => {
  const F = c.trip && busy(c) && c.F, q = pendingCue(c, F);
  return q && {side:q.side, end:F ? (F.now0 ?? c.t - F.t) + q.end : q.end};
};
G.road.face = (c, sd) => {
  const q = pendingCue(c, c.trip && busy(c) && c.F);
  if (q && (sd == null || sd === q.side)) q.faced = 1;
  return '';
};
// Fight the next pull yourself. G.road.pull(c, pack) opens it and returns true, or returns false and the quick maths plays it, at once and without resting first.
G.road.pull = () => false;
const FIGHTS = m => (G.LOOKS[m.n] || [])[6], KIND = m => FIGHTS(m) === 'v' ? 'venom' : m.type === 'Beast' ? 'beast' : m.type === 'Undead' ? 'undead' : m.type === 'Humanoid' ? FIGHTS(m) === 'h' ? 'healer' : FIGHTS(m) === 'c' ? 'caster' : 'brute' : 'beast';
// Field enemies use relative level and encounter difficulty. Idle dummy DPS
// and effective health do not describe the live kit or its player.
const armed = (c, m) => { const {ms, ...src} = m; return [KIND(m), {n:m.n, level:m.lvl, power:Math.round((.82 + .04 * clamp((c.lvl - 10) / 10, 0, 1)) * 1.06 ** (m.lvl - c.lvl) * Math.min(1, .7 + c.lvl * .03) * (m.trait ? (m.challenge ? [1.2, 1.4, 1.6] : [.85, 1, 1.2])[m.hunt < 2 ? 0 : m.hunt < 5 ? 1 : 2] : 1) * 1000) / 1000, ...(m.trait ? {leader:true} : m.elite ? {elite:1} : {}), kind:m.type.toLowerCase(), model:m.model || m.n, src}]; };
// Reuse the exact same circles during combat. Each fight has its own
// previous sample. Neither the path nor a requested target comes from a client.
const lastGround=new WeakMap();
G.road.fieldContacts=(c,F)=>{
  const t=c.trip,P=t?.pull,f=P?.field;
  if(!f||F.over||F.a.hp<=0||Object.keys(P.contacts||{}).length>=2)return [];
  const to={x:f.x+F.a.x*.9144,z:f.z+F.a.z*.9144},from=lastGround.get(F)||f;
  lastGround.set(F,to);
  const dx=to.x-from.x,dz=to.z-from.z;
  const time=(f.time??c.t)+(F.t||0);
  if(!dx&&!dz&&from.time!=null&&time-from.time<.15){lastGround.set(F,from);return [];}
  to.time=time;
  const hits=[];
  for(const p of G.road.residents(c,7+Math.hypot(dx,dz),to,time)){
    if(p.id===f.spawn||P.contacts?.[p.id]!=null||t.respawns?.[p.id]>c.t)continue;
    const hit=firstContact(p,from.x,from.z,dx,dz);
    if(hit!==Infinity)hits.push({p,hit});
  }
  return hits.sort((a,b)=>a.hit-b.hit||a.p.id-b.p.id).map(h=>h.p);
};
G.road.fieldMob=(c,site)=>{
  const f=c.trip.pull.field,pair=armed(c,G.newMob(site.n,site.type,site.lvl));
  Object.assign(pair[1],{spawnId:site.id,x:(site.x-f.x)/.9144,z:(site.z-f.z)/.9144});
  return pair;
};
G.road.soloContacts=(c,F,C)=>{
  const P=c.trip?.pull;
  if(!P?.field)return;
  for(const site of G.road.fieldContacts(c,F)){
    const mob=G.road.fieldMob(c,site);
    if(!C.contact(F,C.mob(...mob)))break;
    (P.contacts||={})[site.id]=F.foes.length-1;
    (P.came||=[]).push(mob);
    if(P.came.length>=2)break;
  }
};
G.road.wanderer = c => { const w = armed(c, plain(c, G.ZONE[L[c.trip.at].z])); if (c.trip.pull) (c.trip.pull.came ||= []).push(w); return w; };
// The creature behind a fighter, as this file knows it. A server's fight only gives name, level and kind back
const known = (P, [type, o], i) => (P.mobs[i] || [...(P.came || []), ...(P.help || [])].find(([, x]) => x.n === o.n && x.level === o.level) || [, o])[1].src || G.newMob(o.n || 'Something', type === 'undead' ? 'Undead' : /beast|venom/.test(type) ? 'Beast' : 'Humanoid', o.level || 1);
G.road.attack = (c, chapter, field, site, opening, index=0) => {
  if (chapter !== c.trip?.party?.chapter) return 'The party has already moved on.';
  if (c.trip?.party) return partyAttack(c);
  const e = calmAt(c); if (e) return e; rested(c); const t = c.trip, s = G.cur(c), z = G.ZONE[L[t.at].z], hum = t.ahead.m.some(m => m.type === 'Humanoid' && !m.trait);
  const pack = {seed:Math.floor(R() * 2 ** 31), me:{manualOnly:manual(c), cd:G.combatCooldowns(c), cls:c.cls, n:c.name, level:c.lvl, hp:clamp((c.hp ?? s.hp) / s.hp, .05, 1), res:s.mana ? clamp((c.mp ?? s.mana) / s.mana, 0, 1) * 100 : null, rotation:c.plan || null}, mobs:t.ahead.m.map(m => armed(c, m)), help:hum ? [armed(c, plain(c, z))] : []};
  if(field){
    // Combat uses yards relative to the hero. Keep the direction, distance
    // and positions of every pack member from the actual point of contact.
    field.time=c.t;pack.field=field;pack.help=[];
    if(opening)pack.opening=opening;
    (site?[site]:G.road.senses(c,t.ahead.m)).forEach(({x,z},i)=>{
      Object.assign(pack.mobs[i][1],{x:(x-field.x)/.9144,z:(z-field.z)/.9144});
    });
  }
  if(opening&&index){pack.mobs.unshift(pack.mobs.splice(index,1)[0]);pack.primaryIndex=1;}
  pack.streak = t.streak || 0; t.pull = pack; if (G.road.pull(c, pack)) { t.ahead = null; t.phase = 'fight'; t.from = c.t; c.ph = c.F = null; return ''; }
  t.pull = null; t.pick = 1; c.ph = {k:'travel', end:c.t + 1, tot:1}; return '';
};
// Nobody finished it: the plan takes over from the start
G.road.dropPull = c => { const t = c.trip; if (!t || !t.pull) return; if (t.party) { if (!t.pull.auto) partyAuto(c); return; } t.ahead = {m:t.pull.mobs.map((m, i) => known(t.pull, m, i))}; t.pull = null; t.pick = 2; t.phase = 'work'; c.ph = null; };
// The end of a fight somebody played. r: Combat.result, with mobs (everyone who was there, in order) and played
G.road.settlePull = (c, r) => {
  if (c.trip?.party) return partySettle(c, r);
  const t = c.trip; if (!t || !t.pull) return null; if (r.hp == null) { if(t.pull.field&&t.fieldPos)t.fieldPos.recovering=1; t.pull = null; t.phase = 'work'; c.ph = null; return {n:0, streak:t.streak || 0}; } const s = G.cur(c), p = L[t.at], all = (r.mobs || t.pull.mobs).map((m, i) => { if (!m) return null; const x = known(t.pull, m, i); return {...x, hp:x.max}; }), dead = (r.kills || []).map(i => all[i]).filter(Boolean); for (const m of dead) m.hp = 0;
  const field=t.pull.field;
  if(field && field.at===t.at && t.fieldPos){
    const contacts=Object.entries(t.pull.contacts||{});
    const evaded=new Set(t.fieldPos.evaded||[]);
    for(const [id,index] of contacts)if(!r.kills?.includes(index))evaded.add(+id);
    t.fieldPos.evaded=[...evaded];t.fieldPos.recovering=1;
    if(!G.road.wildlife && r.kills?.length){
      for(const id in t.respawns)if(t.respawns[id]<=c.t)delete t.respawns[id];
      for(const [id,index] of [[field.spawn||t.at,t.pull.primaryIndex||0],...contacts])
        if(r.kills.includes(index))(t.respawns||={})[id]=c.t+30;
    }
    const o=origins[t.at],x=field.x+r.ground?.x*.9144,z=field.z+r.ground?.z*.9144;
    const cave=G.hollows?.level(t.at,field.x);
    if(Number.isFinite(x)&&Number.isFinite(z)&&(cave?
      G.hollows.level(t.at,x)===cave&&G.hollows.clearance(cave,x-cave.base,z)>.5:
      G.road.onLand(t.at,o.x+x,o.z+z)&&G.road.dryStep(t.at,field.x,field.z,x,z)))
      Object.assign(t.fieldPos,{x,z,moved:c.t,reserve:1.5});
  }
  G.finishCooldowns(c,r.cd);
  t.pull = null; t.phase = 'work'; c.hp = clamp(Math.round(r.hp * s.hp), 1, s.hp); if (s.mana && r.res != null) c.mp = clamp(r.res, 0, 1) * s.mana;
  for (const k in r.used || {}) { const mana = k === 'manapot', id = c.bag[k] > 0 ? k : /pot/.test(k) ? Object.keys(c.bag).find(id => G.CONS[id]?.kind === 'potion' && (G.CONS[id].t === 'mp') === mana) : null; if (id && r.used[k]) G.take(c, id, 1); }
  const left = all.filter(m => m && m.hp > 0), F = c.F = {s, resolvedKills:true, m:left[0] || dead[0], adds:left.slice(1), dead, t:r.secs || 0, over:r.win ? 'win' : r.how === 'death' || r.how === 'lose' ? 'lose' : 'fled', played:r.played ? 1 : 0, hp:c.hp, ev:[], grave:0};
  if (!F.m) return null; const n = dead.length; earn(c, p, () => { G.endFight(c, G.ZONE[p.z], F); return 0; }); return {n, streak:c.trip ? c.trip.streak : 0};
};

// ---------- the clock ----------
const step = (c, dt) => { // everything that runs while out, whatever else is happening
  const t = c.trip, p = L[t.at], risky = G.risky(c, p.z); t.sup = Math.max(0, t.sup - dt); if (t.phase !== 'camp') t.warm += dt; if (risky && t.phase !== 'camp') { t.wild += dt; if (c.life && c.life.on && !c.life.began) { c.life.began = c.t; say(c, 'You are in contested land now. From here your one life counts.', 'warn'); } }
};
// The innkeeper offers one ride into a starter zone. No repeat fast travel,
// contested shortcuts or free trips to high-level hunting grounds.
G.road.firstRide = (c,p) => !c.st.ride && !c.st.kills && !c.st.trips && c.lvl===1 &&
  p?.k==='wild' && p.lo<=3 && p.z===c.qzone && !G.risky(c,p.z);
// Something finds you on the road itself: creatures of the land you are crossing, never far above you
const roadDanger = (c, seconds) => {
  const t = c.trip;
  if (seconds <= 0 || t.cue || t.hunted || t.stalk || c.st.kills <= 2) return false;
  const interval = K.prowl[G.risky(c, L[t.at].z) ? 1 : 0];
  if (R() >= 1 - Math.exp(-seconds / interval)) return false;
  t.cue = {end:c.t + K.cue, side:side(), mob:1};
  return true;
};
const prowl = (c, ms, faced = false) => {
  const t = c.trip, z = G.ZONE[L[t.at].z]; if (!z || !(t.phase === 'walk' || (t.phase === 'work' && c.ph?.k === 'scout'))) return; let a = ms;
  if (!a) { c.only = null; const near = z.all.filter(m => !m[5] && m[3] <= c.lvl + 2), pool = near.length ? near : z.all.filter(m => !m[5]), one = () => { const m = pick(pool); return G.newMob(m[1], m[2], clamp(ri(m[3], m[4]), 1, c.lvl + 2)); }; if (!pool.length) return; a = [one()]; if (R() < K.pulls[duty(c).pace][0] * 2) a.push(one()); }
  c.F = G.startFight(G.cur(c), a[0], c, a.slice(1));
  if (faced) c.F.ms += facedDelay;
  c.F.now0 = c.t; c.F.live = G.live; G.road.begin(c, c.F); c.F.tracking = true; c.ph = {k:'fight'};
};
const decide = c => { // where to go next, following orders. Returns true if it set something in motion.
  const t = c.trip, o = duty(c), here = L[t.at]; if (t.hunted && (t.hunted.prey || t.home1)) return false; // on somebody's trail, nothing else matters
  const n = c.t - t.since > (o.hours * H) * .6 ? nearestInn(c, t.at) : null;
  if (!t.home1 && (c.t - t.since + (n ? n.sec : 0) >= o.hours * H || (G.used(c) >= G.slots(c) && !t.find))) { say(c, G.used(c) >= G.slots(c) ? 'Your bags are full. You head home.' : 'Your orders were to be home by now.', 'camp'); if (G.road.bank(c, 'walk')) { t.phase = 'work'; o.hours = Math.min(12, o.hours + 1); return false; } return true; }
  if (t.home1 || t.find || t.roam) return false;
  if (c.grave && !activeGrave(c)) c.grave = null;
  const goal = t.go != null ? L[t.go] : roadGoal(c); if (!goal) return false; if (goal.i === t.at) return false;
  const r = route(c, t.at, goal.i, t.pin || t.at !== t.base || !G.isInn(here)); if (!r || !r.legs.length) { t.go = null; return false; }
  if (t.at === t.base && G.road.firstRide(c,goal) && goal.i===G.road.aim(c)?.i) {
    c.st.ride = 1;
    t.go = goal.i;
    leg(c,{to:goal.i,sec:5});t.lift=1;
    say(c,'The innkeeper gives you a lift to ' + goal.n + '.', 'camp');
    return true;
  }
  const l = r.legs[0]; if (l.by === 'fly') { arrive(c, t.at, 'walk'); fly(c, l.to); return true; } leg(c, l); return true;
};
// Each line has a small fleet spaced a minute apart. Reverse departures
// belong to the same hull after its crossing and turnaround at the dock.
// No mutable timetable, process timer or client-supplied departure time.
const departure=(edge,ready)=>{
  if(edge.kind==='flight')return {...edge,t0:ready,end:ready+edge.sec};
  const lo=Math.min(edge.from,edge.to),hi=Math.max(edge.from,edge.to);
  const dwell=edge.kind==='boat'?20:10,half=edge.sec+dwell;
  const offset=(lo*17+hi*31)%60+(edge.from===lo?0:half);
  // Boarding closes at departure. A request at the boundary takes the next run.
  const run=Math.floor((ready-offset)/60)+1,t0=offset+run*60;
  const fleet=2*half/60,hull=(run%fleet+fleet)%fleet;
  return {...edge,board:t0-dwell,t0,end:t0+edge.sec,
    vessel:edge.kind+'/'+lo+'/'+hi+'/'+hull};
};
G.road.timetable=(c,to)=>{
  const path=G.road.passage(c,to);
  if(!path)return null;
  let end=c.t;
  const legs=path.legs.map(edge=>{
    const leg=departure(edge,end);
    end=leg.end;
    return leg;
  });
  return {from:c.at,to,t0:c.t,end,legs,sec:end-c.t};
};
G.road.crossing=c=>{
  const leg=G.road.transit(c);
  if(!leg?.vessel||c.t<leg.board||c.t>=leg.end)return null;
  return {id:leg.vessel+'/'+leg.t0,vessel:leg.vessel,depart:leg.t0,arrive:leg.end,
    underway:c.t>=leg.t0,progress:clamp((c.t-leg.t0)/leg.sec,0,1)};
};
G.road.contestedLine=leg=>!!leg?.vessel&&[leg.from,leg.to].every(i=>L[i].f==='B'&&!G.homeLand(L[i].z));
G.road.contestedDeck=c=>{
  if(!c?.fly||c.act?.t!=='road'||c.safe>c.t||c.stealth||c.hidden)return null;
  const run=G.road.crossing(c);
  if(!run?.underway)return null;
  const leg=G.road.transit(c);
  return G.road.contestedLine(leg)?{id:run.id,leg}:null;
};
// Deck coordinates are local metres. A move is one short segment, evaluated
// on demand from the same clock as the carrier, including after reconnect.
G.road.deckPosition=(c,time=c.t)=>{
  const crossing=G.road.crossing(c);
  if(!crossing)return null;
  const m=c.fly.deck;
  if(m?.id!==crossing.id){
    let h=0;
    for(const ch of String(c.id))h=Math.imul(h,31)+ch.charCodeAt(0)>>>0;
    return {x:(h%3-1)*.93,z:((h>>>4)%3-1)*.93,yaw:0,moving:false};
  }
  const u=m.end>m.start?clamp((time-m.start)/(m.end-m.start),0,1):1;
  return {x:m.x+(m.toX-m.x)*u,z:m.z+(m.toZ-m.z)*u,yaw:m.yaw,moving:u<1};
};
G.road.deckBounds=kind=>({x:1.66,z:kind==='boat'?4.68:2.78});
function stepDeck(c,a){
  const run=G.road.crossing(c);
  if(!run||run.id!==a.id||Object.keys(a).length!==4||!Number.isFinite(a.x)||!Number.isFinite(a.z))return 'Board this crossing first.';
  const leg=G.road.transit(c),bound=G.road.deckBounds(leg.kind);
  if(Math.abs(a.x)>bound.x||Math.abs(a.z)>bound.z)return 'Stay inside the rails.';
  const p=G.road.deckPosition(c),dx=a.x-p.x,dz=a.z-p.z,d=Math.hypot(dx,dz);
  if(d<.01)return '';
  if(leg.kind==='boat'){
    const k=clamp((-p.x*dx+(2.42-p.z)*dz)/(d*d),0,1);
    if(Math.hypot(p.x+dx*k,p.z+dz*k-2.42)<.36)return 'Walk around the mast.';
  }
  c.fly.deck={id:run.id,x:p.x,z:p.z,start:c.t,end:c.t+d/4,toX:a.x,toZ:a.z,yaw:Math.atan2(dx,dz)};
  return '';
}
const fly = (c,to,manual=false) => {
  const path=G.road.timetable(c,to);
  if(!path)return 'No passage from here.';
  const {legs,end}=path;
  if(c.job&&c.job.n>c.job.done)c.job.left??=c.t;
  delete c.cityDoor;
  c.fly={from:c.at,to,t0:c.t,end,legs,manual};
  G.setAct(c,{t:'road'});
  say(c,`You leave ${L[c.at].n} for ${L[to].n}.`,'quest');
  return '';
};
G.road.transit=c=>{
  const f=c.fly;
  if(!f)return null;
  if(c.trip?.deck)return c.trip.deck.leg;
  if(f.drop)return f;
  return f.legs?.find(l=>l.end>c.t)||f.legs?.at(-1)||{...f,kind:G.CONT[L[f.from].z]===G.CONT[L[f.to].z]?'flight':'boat'};
};
// The atlas, renderer and realm observe the same straight leg. Its ground
// projection is for visibility only. A passenger cannot interact on foot.
G.road.flightPose=(c,time=c.t)=>{
  const leg=G.road.transit(c);
  if(leg?.kind!=='flight')return null;
  const a=origins[leg.from],b=origins[leg.to];
  const u=clamp((time-leg.t0)/(leg.end-leg.t0),0,1);
  if(leg.drop){
    const {x,z,dx,dz,yaw}=leg.drop;
    return {air:true,at:leg.from,x:x+dx*u,z:z+dz*u,yaw,descent:u,seconds:leg.end-leg.t0};
  }
  const dx=b.x-a.x,dz=b.z-a.z;
  return {air:true,at:leg.from,x:dx*u,z:5+dz*u,yaw:Math.atan2(dx,dz)};
};
G.road.hasParachute=c=>c.lvl>=60&&(c.eq.tr1===G.PARACHUTE||c.eq.tr2===G.PARACHUTE);
// Project onto the same land discs and road corridors as onLand. A jump
// over the sea glides inland. Never accept a destination from the client.
G.road.landing=p=>{
  const o=origins[p.at],land=G.road.land(p.at),x=o.x+p.x,z=o.z+p.z;
  let cx=x,cz=z;
  if(!G.road.onLand(p.at,x,z)){
    let best=Infinity;
    function consider(u,v,r){
      const d=Math.hypot(x-u,z-v);
      if(d-r>=best)return;
      best=d-r;cx=u+(x-u)*r/d;cz=v+(z-v)*r/d;
    }
    for(const s of land.sites)consider(s.x,s.z,635);
    for(const s of land.roads){
      const dx=s.bx-s.x,dz=s.bz-s.z;
      const u=clamp(((x-s.x)*dx+(z-s.z)*dz)/(dx*dx+dz*dz||1),0,1);
      consider(s.x+dx*u,s.z+dz*u,325);
    }
  }
  const w=wharves.get(o.world),h=G.hollows;
  function clear(u,v){
    const town=G.cities?.at(p.at,u,v,56);
    if(town?.lots.some(b=>Math.abs(u-town.x-b.x)<b.a+.6&&Math.abs(v-town.z-b.z)<b.b+.6))return false;
    if(w&&(u-w.x)*w.side>4&&(u-w.x)*w.side<27&&v-w.z> -39&&v-w.z<13)return false;
    if(h&&(h.nearMouth(o.world,u,v,6)||o.world===h.origin.world&&h.wet(u-h.origin.x,v-h.origin.z,1)))return false;
    if(G.startWater?.wet(o.world,u,v,1)||!G.road.onLand(p.at,u,v))return false;
    const at=nearestField(land,u,v);
    if(at==null||h?.level(at,u-origins[at].x)||G.terrain?.footing(at,u,v,0,0)===false)return false;
    return {at,dx:u-x,dz:v-z};
  }
  // Keep a clear drop vertical. Check progressively wider rings only for
  // roofs, ponds and steep or otherwise impassable ground.
  for(let radius=0;radius<=128;radius+=radius<12?1:4){
    const n=radius?16:1;
    for(let i=0;i<n;i++){
      const angle=p.yaw+2*Math.PI*i/n;
      const target=clear(cx+radius*Math.sin(angle),cz+radius*Math.cos(angle));
      if(target)return target;
    }
  }
};
function jump(c){
  const leg=G.road.transit(c);
  if(leg?.kind!=='flight'||leg.drop||c.trip||c.act?.t!=='road'||c.t<leg.t0||c.t>=leg.end)
    return 'Jump from a raven in flight.';
  if(!G.road.hasParachute(c))return 'Equip the '+G.PARACHUTE+' at level 60 first.';
  const p=G.road.flightPose(c),target=G.road.landing(p);
  if(!target)return 'No clear landing nearby. Stay aboard for now.';
  const {at,dx,dz}=target,sec=5+Math.hypot(dx,dz)/14;
  c.fly={kind:'flight',from:leg.from,to:at,t0:c.t,end:c.t+sec,manual:true,
    drop:{x:p.x,z:p.z,dx,dz,yaw:p.yaw}};
  say(c,'You leave the raven above '+L[at].n+'.','quest');
  return '';
}
function touchDown(c){
  const {from,to:at,end}=c.fly,pose=G.road.flightPose(c,end);
  // The last departure inn remains home. No destination credit, crafting
  // time, arrival rest or automatic gathering comes with an early exit.
  c.fly=null;c.at=from;
  const why=G.road.start(c,{orders:{goal:'quests',again:0}});
  if(why){G.setAct(c,null);G.road.resume(c);say(c,why,'warn');return;}
  Object.assign(c.trip,{at,go:at,pin:1,phase:'work'});
  c.only=local(c,L[at]);
  lookAhead(c,G.ZONE[L[at].z]);
  openField(c);
  const r=c.trip.roam;
  Object.assign(r,{x:origins[from].x+pose.x-origins[at].x,z:origins[from].z+pose.z-origins[at].z,yaw:pose.yaw});
  notice(c,r.x,r.z);
}
G.road.fly = (c,to) => {
  if(c.fly)return 'Land first.';
  if(!G.road.parked(c)||c.spoils||c.grief>c.t||c.act)return 'Finish your activity at the inn first.';
  if(to===c.at)return 'You are already there.';
  return fly(c,to,true);
};
G.road.flySec = (c,to) => G.road.timetable(c,to)?.sec??Infinity;


// On the next repeat, stop short of the lost site if the usual approach
// already passes the same resource. Keep the selected inn and return budget.
const gatherDetour = (c, goal, path) => {
  const o = c.duty, loss = c.last?.party?.priorLoss || c.last;
  if (!loss?.avoidGoal || loss.avoidGoal !== o.goal || o.foe !== 'avoid' ||
      loss.at !== o.place || goal.i !== o.place || c.grave || beaten(c) ||
      path.legs.some(l => l.by !== 'walk')) return null;
  const node = nodesAt(c,goal,o.goal), home = nearestInn(c,goal.i);
  if (!node || !home) return null;
  let elapsed = 0, stop = null;
  for (const leg of path.legs) {
    const p = L[leg.to];
    if (p === goal || G.isInn(p)) break;
    elapsed += leg.sec;
    if (p.k !== 'wild' || p.z !== goal.z || p.lv > goal.lv || G.depth(c,p) > G.depth(c,goal) ||
        nodesAt(c,p,o.goal) !== node) continue;
    const back = nearestInn(c,p.i);
    if (!back || back.i !== home.i || back.sec > home.sec || elapsed + back.sec + 22 > o.hours * H ||
        back.legs.some(l => l.to === goal.i || (l.to !== back.i && L[l.to].z !== goal.z))) continue;
    stop = p;
  }
  return stop;
};

G.road.departAt = c => Math.max(c.wake || 0, c.grief || 0, c.job ? c.job.t0 + c.job.T * c.job.n : 0);
G.sim.RUN.road = (c, a, max) => {
  if (c.trip?.party) return partyStep(c, max);
  const o = duty(c);
  if(c.trip?.deck){
    const t=c.trip;
    if(t.phase==='fight')return max;
    if(t.hunted.until>c.t+1e-6)return Math.min(max,t.hunted.until-c.t);
    t.cue=null;meet(c);return 0;
  }
  if(c.fly){
    const {end,to,manual}=c.fly,left=end-c.t;
    if(left>max)return max;
    if(c.fly.drop){
      const start=c.t;
      c.t=end;
      try{touchDown(c);}finally{c.t=start;}
      return Math.max(0,left);
    }
    c.at=to;c.fly=null;c.wake=end+K.rest;
    G.road.resume(c,end);
    if(manual)G.setAct(c,null);
    return Math.max(.01,left);
  }
  if (!c.trip) { // at an inn with orders to keep going
    if (!o.again) { G.setAct(c, null); return 0; }
    G.road.resume(c);
    const w = G.road.departAt(c) - c.t; if (w > 0) { G.addRest(c, Math.min(w, max)); return Math.min(w, max); }
    // Complete a queued batch before packing. An alt's commission belongs
    // to the account workshop and still needs explicit collection.
    if (c.job?.by === c.id) G.road.jobTick(c, c.t, c);
    if (c.grave && !activeGrave(c)) c.grave = null;
    const goal = roadGoal(c); if (!goal) { G.setAct(c, null); return 0; }
    const r = route(c, c.at, goal.i); if (!r) { G.setAct(c, null); return 0; } if (r.legs.length && r.legs[0].by === 'fly') { fly(c, r.legs[0].to); return 0.01; }
    const stop = gatherDetour(c, goal, r);
    const e = G.road.start(c); if (e) { G.setAct(c, null); return 0; }
    if (stop) {
      c.trip.go = stop.i;
      c.trip.detour = {from:goal.i, to:stop.i};
      say(c, `After losing at ${goal.n}, you stop at ${stop.n} for the same resource this trip.`, 'camp');
    }
    return 0.01;
  }
  const t = c.trip; if (t.phase === 'fight') { if (c.t + max - t.from > 600) { if (t.pull) { G.road.dropPull(c); return 0; } if (!G.road.judge) G.road.settle(c, G.road.auto(c)); } return max; } // someone else is deciding this fight; nothing else moves
  if (t.then && !busy(c)) { const [f, x] = t.then; t.then = null; const e = G.road[f](c, x); if (e) say(c, e, 'warn'); return .01; }
  let lim = max; if (t.hunted && (t.hunted.foe.pair || !busy(c))) { lim = Math.min(lim, Math.max(0, t.hunted.until - c.t)); if (lim <= 0) { meet(c); return 0; } }
  if (!busy(c)) { // somebody watching from the trees, or nothing at all
    const s = t.stalk; if (s && s.due) { strike(c); return 0; }
    if (t.cue) { if (c.t >= t.cue.end - 1e-6) { const q = t.cue; t.cue = null; if (q.mob) { prowl(c, null, q.faced); return 0; } if (s && s.on) { s.due = 1; s.faced = q.faced; return 0; } } else lim = Math.min(lim, t.cue.end - c.t); }
    else if (s) { if (c.t >= s.end) t.stalk = null; else if (c.t >= s.at) { if ((c.hp ?? 1e9) >= G.cur(c).hp * K.stalkMin) { s.on = 1; t.cue = {end:c.t + K.cue, side:side()}; return 0; } s.at = c.t + 5; } else lim = Math.min(lim, s.at - c.t); }
    else if (G.live && t.phase !== 'camp' && R() < max / 240) t.cue = {end:c.t + K.cue, side:side()};
  }
  // Enemy players, checked in small steps so a long absence meets as many as a short one
  if (!t.hunted && !t.stalk && (t.next == null || t.next <= c.t)) { if (t.next != null && R() < 1 - Math.exp(-G.road.threat(c, L[t.phase === 'walk' && t.to != null ? t.to : t.at]) * 60 / H)) { roll(c); if (!c.trip) return 0; } t.next = c.t + 60; if (t.hunted) return 0; }
  lim = Math.min(lim, t.next > c.t ? t.next - c.t : 60);
  // Timed relic camp still runs the normal ambush checks above. Manual camp,
  // recall, a full bag and the planned deadline take precedence.
  const relic = readyKey(o.returnOn);
  if (relic && t.relics?.includes(relic) && !t.stay && !t.home1 && !t.hunted &&
      (t.phase === 'work' || t.phase === 'camp') && !busy(c) && L[t.at].k === 'wild') {
    const home = nearestInn(c,t.at);
    if (home) {
      const {eligible} = G.road.relicTiming(c,relic);
      const leave = Math.min(eligible, t.since + o.hours * H) - home.sec;
      if (leave <= c.t + 1e-6 || G.used(c) >= G.slots(c)) {
        if (!G.road.bank(c,'walk')) return .01;
      } else {
        delete t.enterField; closeField(t); t.phase = 'camp'; t.ahead = null; c.ph = c.F = null;
        const dt = Math.min(lim, leave - c.t);
        G.sim.recover(c,dt); step(c,dt); return dt;
      }
    }
  }
  if (t.phase === 'camp') { if (t.stay && !t.hunted) { G.sim.recover(c, lim); return lim; } if (decide(c)) return .01; if (!c.trip) return 0; t.phase = L[t.at].k === 'wild' ? 'work' : 'camp'; if (t.phase === 'camp') { G.sim.recover(c, lim); step(c, lim); if (t.go === t.at || !o.again) return lim; if (G.isInn(L[t.at]) && G.welcome(c, L[t.at])) { arrive(c, t.at, 'walk'); return .01; } return lim; } return .01; }
  if (t.phase === 'walk') {
    if (busy(c) || c.ph && c.ph.k === 'rest') { // the road has to wait
      const p = L[t.at], fight = busy(c); let u; if (fight) u = earn(c, p, () => G.sim.RUN.zone(c, {t:'zone', z:p.z}, lim)); else { u = Math.min(lim, Math.max(0, c.ph.end - c.t)); G.sim.recover(c, u); }
      if (c.trip !== t) return u; step(c, u); t.sent = 0; if (t.phase !== 'walk') return u; t.from += u; t.end += u; if (busy(c)) return u;
      const s = G.cur(c), need = (s.hp * .95 - (c.hp ?? s.hp)) / (s.hp * .045); if (fight && t.pick !== 2) c.ph = need > 0 && c.hp < s.hp * K.calm[o.pace] ? {k:'rest', end:c.t + u + need, tot:need, from:c.t + u} : null; else if (fight) { t.pick = 0; prowl(c, t.ahead && t.ahead.m); } else if (c.t + u >= c.ph.end - .01) c.ph = null; if (!busy(c)) t.ahead = null; return u;
    }
    if (roadDanger(c, Math.min(lim, t.end - c.t))) return 0;
    const left = t.end - c.t; G.sim.recover(c, Math.min(lim, Math.max(0, left))); if (left > lim) { step(c, lim); return lim; }
    if(t.approach?.stop){
      const {jx:x,jz:z}=t.approach;
      t.fieldPos={x,z,moved:c.t+left,reserve:1.5};
    }
    step(c, Math.max(0, left)); delete t.approach; delete t.lift; t.at = t.to; t.to = null; t.from = c.t; const p = L[t.at], u = Math.max(.01, left);
    if (G.welcome(c, p) && (t.at !== t.base || t.home1 || t.go === t.at)) { c.t += u; arrive(c, t.at, 'walk'); c.t -= u; return u; }
    if (t.go === t.at) { if (p.k === 'wild' && o.goal === 'quests') t.go = t.at; t.phase = p.k === 'wild' ? 'work' : 'camp'; if (p.k === 'door') t.stay = 1; }
    else { t.phase = 'camp'; if (t.go != null || t.home1) { const r = route(c, t.at, t.go, 1); if (r && r.legs.length) { c.t += u; leg(c, r.legs[0]); c.t -= u; } } }
    return u;
  }
  // ---------- work: fight or gather here ----------
  const p = L[t.at]; if (p.k !== 'wild') { t.phase = 'camp'; return .01; }
  const calm = !c.ph || c.ph.k !== 'fight'; if (calm && (t.look == null || t.look <= c.t)) { t.look = c.t + 30; if (o.goal === 'quests' && t.go === t.at && !t.pin && !t.roam && t.reclaim==null) { const w = G.road.aim(c); if (w && w.i !== t.at && G.nextQuest(c, G.ZONE[w.z])) t.go = null; } if (decide(c)) return .01; if (!c.trip) return 0; }
  const node = G.road.isGather(o.goal) ? nodesAt(c, p, o.goal) : null;
  if (calm && c.grave && !activeGrave(c)) c.grave=null;
  if (t.reclaim!=null && !c.grave) delete t.reclaim;
  if (calm && c.grave?.at===t.at && (t.reclaim===t.at || (!t.roam && !t.pin && autoRecover(c)))) {
    delete t.reclaim;
    const m = G.newMob(c.grave.by, c.grave.type, Math.max(1, c.grave.lvl));
    c.ph = {k:'fight'};
    c.F = G.startFight(G.cur(c), m, c);
    c.F.now0 = c.t; c.F.live = G.live; c.F.grave = 1;
    G.road.begin(c, c.F);
  }
  const target = o.goal === 'hunt' && o.place === p.i && o.quarry != null && p.m.find(m => !m[5] && m[0] === o.quarry);
  const training = c.roadProgress?.stop===t.at && c.roadProgress.level===c.lvl &&
    (beaten(c) || c.roadProgress.practice) && o.goal==='quests' && !t.pin && !t.roam && t.go==null;
  c.only = training ? practiceMobs(c,p) : target ? [target] : o.goal === 'quests' && G.nextQuest(c, G.ZONE[p.z]) && (G.road.questPlace(c, p.z) || {}).p === p ? null : local(c, p);
  // A chosen detour consumes real travel time before exposing a new pack.
  // The same species can be required by the current hunt or its leader.
  if(t.bypass&&!busy(c)){
    if(!node&&t.bypass.end>c.t+1e-6){
      const u=Math.min(lim,t.bypass.end-c.t);
      G.sim.recover(c,u);step(c,u);
      if(t.bypass?.end<=c.t+u+1e-6){
        delete t.bypass;
        if(c.ph?.k==='travel')c.ph=null;
        if(!t.ahead)lookAhead(c,G.ZONE[p.z]);
      }
      return u;
    }
    delete t.bypass;
  }
  if (!node && !busy(c) && !t.ahead) lookAhead(c, G.ZONE[p.z]);
  // A passing warning can delay entry. A takeover or change of orders
  // cancels it, so a failed arrival never blocks subsequent orders.
  if (t.enterField && !t.pick && (!t.cue || t.hunted)) {
    delete t.enterField;
    if (t.go === t.at && G.road.canRoam(c)) openField(c);
  }
  if (!node && !busy(c) && !t.pick && (t.roam || t.enterField || manual(c))) {
    // No new voluntary pull, treasure roll or order handoff while choosing a fight.
    rested(c);
    if (c.ph && c.ph.end <= c.t) c.ph = null;
    G.sim.recover(c, lim); step(c, lim); return lim;
  }
  rested(c); const used = earn(c, p, () => {
    if (node && !busy(c)) return gatherStep(c,node,lim);
    const u = G.sim.RUN.zone(c, {t:'zone', z:p.z}, lim); if ((target || training) && calm && c.F && !c.F.over && !c.F.grave) c.F.tracking = true; return u;
  }, node);
  if (!c.trip || c.trip !== t) return used; step(c, used); if (t.sent) { t.sent = 0; return used; }
  // Something worth staying for
  const near = !G.risky(c, p.z); if (t.find) { if (t.find.at !== t.at) { say(c, `You left ${t.find.n} behind.`, 'warn'); t.find = null; } else if (c.t + used >= t.find.end) { const f = t.find; t.find = null; const v = Math.round(f.v); if (f.big) { t.prize = {n:f.n, v:v * K.prizePay / K.findPay}; say(c, `You have ${f.n}. It is too heavy for a n_5821, and everyone on the road can see it.`, 'ding'); t.heat = c.t + 12 * H; } else { c.gold += v; if (R() < (near ? .35 : .8)) G.loot(c, G.randomGear(c.lvl + ri(2, 5), R() < (near ? .1 : .35) ? 3 : 2, c.cls, G.weights(c), c.lvl), 'Inside you find'); say(c, `It paid off: ${f.n}.`, 'good', v); } } }
  else if (!t.home1 && !t.prize && R() < 1 - Math.exp(-(near ? K.findNear : K.find) * used / H)) { const big = !near && R() < K.prize, sec = near ? K.findSecNear : K.findSec; t.find = {n:pick(G.FINDS[big ? 'big' : p.m.some(m => m[2] === 'Beast') && R() < .4 ? 'beast' : G.ZONE[p.z].look] || G.FINDS.any), at:t.at, t0:c.t, end:c.t + sec, big:big ? 1 : 0, v:G.road.hourly(c.lvl) * (near ? K.findPayNear : K.findPay) * rnd(.8, 1.25)}; say(c, `You found ${t.find.n}. Stay here ${near ? 'fifteen minutes' : 'two more hours'} and it is yours.`, 'find'); }
  return used;
};
G.road.prey = (c, p) => p?.k === 'wild' ? p.m.filter(m => !m[5] && m[3] <= c.lvl + 2) : [];
G.road.goal = c => {
  if(c.trip?.party?.chapter==='company')return null;
  const rule = c.duty?.returnOn;
  if (!rule || !c.trip) return null;
  const k = readyKey(rule);
  if (k) {
    const {eligible,left} = G.road.relicTiming(c,k);
    const done = eligible != null && (left === 0 || left <= (nearestInn(c,c.trip.at)?.sec || 0));
    return {label:G.RELICS[k].n + ' when ready', done};
  }
  if (rule === 'relic') return {label:'a relic', done:!!c.trip.relics?.length};
  if (rule === 'upgrade' || rule === 'rare') {
    const done = c.trip.finds?.some(d => d.rows.some(r => !r.lost && ['Kept','Equipped'].includes(r.outcome) && (rule === 'upgrade' ? r.up : G.item(r.id).q >= 3)));
    return {label:rule === 'upgrade' ? 'a gear upgrade' : 'rare or better gear', done};
  }
  const kind = rule.slice(0,-2), need = +rule.slice(-2);
  const count = Object.entries(G.road.haul(c).items).reduce((sum,[id,n]) => sum + (G.item(id)?.g === kind ? n : 0),0);
  return {label:need + ' ' + kind, count, need, done:count >= need};
};
// Runs some work and pays for it: better for deeper land and longer stays. Sends the character home when the standing orders are met.
const earn = (c, p, work, node) => {
  const t = c.trip, g0 = c.gold, b0 = {...c.bag}, x0 = c.ses ? c.ses.xp : 0, k0 = c.st.kills, F0 = c.F, used = work(), F = c.F || F0; if (!c.trip || c.trip !== t) return used;
  watchProgress(c,t,used,c.st.kills-k0,(c.ses?.xp||0)-x0);
  if (c.st.kills > k0 || node) {
    t.kills += c.st.kills - k0; t.xp = (t.xp || 0) + (c.ses ? c.ses.xp - x0 : 0); const m = G.road.mult(c, p) - 1;
    if (c.gold > g0) c.gold = Math.max(g0, Math.round(g0 + (c.gold - g0) * (1 + m)));
    for (const id in c.bag) { const it = G.item(id), d = c.bag[id] - (b0[id] || 0); if (d > 0 && it.mat) { const x = d * m, k = Math.floor(Math.abs(x)) + (R() < Math.abs(x) % 1 ? 1 : 0); if (x > 0) c.bag[id] += k; else c.bag[id] = Math.max(b0[id] || 0, c.bag[id] - k) || (delete c.bag[id], 0); } }
    for (const id in c.bag) if (!(c.bag[id] > 0)) delete c.bag[id];
    if (c.st.kills > k0 && m > 0 && R() < .022 * m) G.loot(c, G.randomGear(Math.max(4, c.lvl + ri(0, 4)), R() < .05 ? 3 : 2));
    if (c._drop) for (const r of c._drop.rows) if (G.item(r.id).mat) r.n = (c.bag[r.id] || 0) - (b0[r.id] || 0);
    const extra = G.road.lifePct(c); if (extra && c.ses) G.addXP(c, (c.ses.xp - x0) * extra / 100);
  }
  // Recovered goods already belonged to the character. Only new drops earn bonuses.
  if (F?.grave && F.over === 'win') {
    F.grave=0;
    if (c.grave && c.grave.until>c.t+used) {
      if (c._drop) c._drop.recovered=true;
      c.t+=used; reclaim(c); c.t-=used;
    } else c.grave=null;
  }
  if (c._drop) {
    G.finishDrop(c); const d = c.drops.log.at(-1), goal = G.road.goal(c);
    if (goal && goal.done && !t.home1 && !t.hunted && !G.road.bank(c, 'walk')) { d.home = goal.label; say(c, 'Heading home with ' + goal.label + '.', 'good'); t.sent = 1; }
  }
  return used;
};
const local = (c, p) => { const a = p.m.filter(m => !m[5] && m[3] <= c.lvl + 2 && m[4] >= c.lvl - 7); return a.length ? a : [p.m.reduce((x, m) => Math.abs(m[3] - c.lvl) < Math.abs(x[3] - c.lvl) ? m : x)]; };
G.FINDS = {any:['a half-buried strongbox', 'an abandoned camp, still warm', 'a dead courier with a treasure map'], beast:['fresh tracks of something very large', 'a lair full of old bones and older rings', 'the trail of a white stag'], forest:['a bandit cache under the roots', 'a hollow oak with a lock on it'], snow:['a sled frozen into the drift', 'a cave behind the ice'], night:['a moonwell nobody has drained yet', 'a sealed barrow'], plains:['a tinker’s wagon on its side', 'a burial mound with a draught coming out'], desert:['a wreck with its hold unopened', 'a well with something shining in it'], gloom:['an unopened crypt', 'a locked chapel'], jungle:['a sealed temple vault', 'the wreck of a smuggler’s ship'], swamp:['a sunken cart', 'a witch’s hut, door ajar'], fire:['a forge still burning', 'a dwarf’s safe, only slightly melted'], hyjal:['a seed pod the size of a cart', 'a shrine nobody robbed yet'], autumn:['a cider cellar with a false wall', 'an old war chest'], sky:['a nest woven out of silver wire', 'a lift shaft that still works'],
  big:['a dragon’s skull', 'half a siege engine', 'a bronze idol as tall as you', 'a king’s stone coffin']};
// Enter a dungeon from its door. Its loot is part of the haul; a wipe costs time but not the one life, because your group gets you up.
G.road.enter = (c, n, loop, friends = []) => {
  if (c.trip?.party) return 'Return to the inn to change the route.'; const d = G.INST[n], t = c.trip; if (!d) return 'There is no such dungeon.'; if (!t || t.phase === 'walk' || !L[t.at].d.includes(n)) return `Travel to the entrance first.`; if (t.phase === 'fight' || busy(c)) return 'Not in the middle of a fight.'; const e = G.canEnter(c, d); if (e) return e + '.'; delete t.enterField; closeField(t); t.stay = 1; t.phase = 'camp'; G.setAct(c, {t:'inst', n, loop:!!loop && !d.raid, friends}); return ''; };
G.road.doorOf = n => L.find(p => p.d.includes(n));
{ const inst = G.sim.RUN.inst; G.sim.RUN.inst = (c, a, max) => { const u = inst(c, a, max); if (c.trip) { step(c, u); c.trip.wild -= G.risky(c, L[c.trip.at].z) && c.trip.phase !== 'camp' ? u : 0; } return u; }; }
G.road.camp = c => {
  if (c.trip?.party) return 'Return to the inn to change the route.'; const t = c.trip; if (!t) return 'You are at an inn.'; if (t.phase === 'fight') return 'Not in the middle of a fight.'; if (t.phase === 'walk') return 'You are on the move.'; if (busy(c)) { t.then = ['camp', 0]; return ''; } G.forfeitTrial(c); delete t.enterField; closeField(t); t.stay = t.stay ? 0 : 1; t.phase = t.stay ? 'camp' : L[t.at].k === 'wild' ? 'work' : 'camp'; c.ph = c.F = null; return ''; };
G.road.away = c => { if (c.trip?.party) return partyHome(c); if(c.fly){c.at=c.fly.drop?c.fly.from:c.fly.to;c.fly=null;G.road.resume(c);} if (c.trip && c.trip.phase !== 'fight') { arrive(c, c.trip.base, 'orders'); } G.setAct(c, null); }; // the twelve hours are up: they see themselves home

// ---------- the weekly war ----------
// One contested region a week. `front` runs from -100 (the second faction holds it) to 100 (the first). Results move it, less the further it has gone.
const REGIONS = ['n_23', 'n_18', 'n_15', 'n_21', 'n_17', 'n_22', 'n_31', 'n_29', 'n_30', 'n_26'];
G.war = {week:-1, region:'', front:0, given:{A:0, H:0}, last:'', held:''};
G.road.warTick = t => {
  const W = G.war, w = G.week(t * 1000), r = REGIONS[((w % REGIONS.length) + REGIONS.length) % REGIONS.length]; if (W.week === w) { const d = Math.floor((t - W.at) / H); if (d > 0) { for (let i = 0; i < Math.min(d, 200); i++) W.front = clamp(W.front + rnd(-1.6, 1.6) - W.front * .012, -100, 100); W.at += d * H; W.dirty = 1; } return W; }
  if (W.week >= 0) { W.last = W.region; W.held = W.front > 0 ? 'A' : 'H'; } Object.assign(W, {week:w, region:r, front:rnd(-6, 6), given:{A:0, H:0}, at:t, dirty:1}); return W;
};
G.road.push = (c, amount) => { const W = G.road.warTick(c.t), s = c.f === 'A' ? 1 : -1, ahead = Math.max(0, W.front * s) / 100; W.front = clamp(W.front + s * amount * (1 - .7 * ahead), -100, 100); W.given[c.f] += amount; W.dirty = 1; };
// The quartermaster records donated vendor value in copper, separate from military standing.
G.road.deliver = (c, list) => {
  if (c.trip) return 'Bring it to an inn first.'; const ids = Object.keys(list); if (!ids.length) return 'Choose something to give.';
  for (const id of ids) { const n = list[id]; if (!Number.isInteger(n) || n < 1 || G.loose(c, id) < n) return 'You do not have that to give.'; }
  const value = G.road.worth(list);
  for (const id of ids) G.take(c, id, list[id]);
  c.st.supplied = (c.st.supplied || 0) + value;
  say(c, 'The quartermaster records supplies worth', 'good', value);
  return '';
};

// ---------- the workshop: crafting through every character parked in a city ----------
// job = {r, n, done, t0, T, by}: lives on the crafter, uses up the maker's materials when it starts and pays out while the crafter stays in town.
G.hasAH = p => p.k === 'city' || p.k === 'ah';
G.road.deployed = c => !!c.id&&G.acct?.chars?.some(h=>h.trip?.party?.mate===c.id);
G.road.parked = c => !c.trip && !c.fly && !G.road.deployed(c) && G.isInn(L[c.at]);
// Deleting either end of an unsettled commission would strand paid inputs.
G.road.openCommission=(A,c)=>{
  const maker=A.chars.find(w=>w.job?.autoSettle&&w.job.by!==w.id&&
    (w===c||w.job.by===c.id)&&A.chars.some(h=>h.id===w.job.by));
  if(!maker)return '';
  const owner=A.chars.find(h=>h.id===maker.job.by);
  return 'Finish '+maker.name+'’s batch for '+owner.name+' first. Return both heroes to an inn and switch to '+owner.name+' to settle it.';
};
G.road.workers = A => A.chars.filter(c => G.road.parked(c) && G.hasAH(L[c.at]));
G.road.makeable = (c, w, r) => { const s = w.prof[r.p]; if (!s || s.s < r.sk || (r.favor && !w.done['rec:' + r.n])) return 0; let n = 9999; for (const x of r.re) { const m = G.MATS[x.n]; n = Math.min(n, Math.floor(G.count(c, x.n) / x.c) + (m && m.buy ? Math.floor(c.gold / (m.buy * x.c)) : 0)); } return n; };
// Stock belongs to the commissioner. Reserve real inputs only while at home.
// Each maker still has exactly one workshop clock, including across deployment.
const supplyRecipe=r=>r&&!r.gear&&['food','potion','bandage','elixir'].includes(r.kind);
G.road.stock=(c,w,id,target)=>{
  const r=G.RECIPES[id];
  if(!G.road.parked(c)||c.act||!w||!G.acct.chars.includes(w)||!Number.isInteger(id)||
    !supplyRecipe(r)||![0,4,12,20].includes(target))return 'Choose a supply order at the inn.';
  if(!target){delete c.stock;return '';}
  if(!w.done['made:'+r.n])return 'Finish one piece with this crafter first.';
  if(!G.road.parked(w)||w!==c&&!G.hasAH(L[w.at]))return 'Bring the maker to a city workshop.';
  c.stock={maker:w.id,id,target};
  G.road.maintain(c);
  return '';
};
function changeMaker(c,w,work){
  if(w!==c&&G.road.settleMate)G.road.settleMate(w,work,c);
  else work();
}
const rawReserve=id=>G.MATS[id]?.g==='meat'?1:0;
G.road.stockStatus=c=>{
  const s=c.stock,r=G.RECIPES[s?.id],w=mateFor(s?.maker);
  if(!s||!supplyRecipe(r))return null;
  const need=Math.ceil((s.target-G.count(c,r.n))/r.q);
  const inputs=r.re.map(x=>({id:x.n,available:Math.max(0,G.loose(c,x.n)-rawReserve(x.n)),per:x.c}));
  const qty=Math.max(0,Math.min(need,...inputs.map(x=>Math.floor(x.available/x.per))));
  const missing=inputs.filter(x=>x.available<x.per).map(x=>(x.per-x.available)+' × '+G.t(x.id));
  const status=need<=0?'Stock ready':
    !w||!w.done['made:'+r.n]||!(w.prof[r.p]?.s>=r.sk)?'Choose a trained maker':
    !G.road.parked(w)||w!==c&&!G.hasAH(L[w.at])?'Waiting for the maker to return':
    w.job?w.job.by===c.id&&w.job.r===s.id&&!w.job.customer&&!w.job.infirmary?'Making supplies':'Waiting for the current job':
    !qty?'Short for the next batch · '+missing.join(', '):'Ready to make '+qty*r.q;
  return {w,r,qty,status};
};
function replenish(c,w,start=c.t){
  if(!c.stock||c.stock.maker!==w.id||w.job||!G.road.parked(w)||w!==c&&!G.hasAH(L[w.at]))return;
  const state=G.road.stockStatus(c);
  if(!state?.qty||!w.done['made:'+state.r.n])return;
  changeMaker(c,w,()=>{
    if(!G.road.job(c,w,c.stock.id,state.qty))w.job.t0=start;
  });
}
// Backdate a queued refill only within time spent idle at the inn. While
// travelling, new materials and finished batches become available on return.
G.road.maintain=(c,report,idleSince=c.t)=>{
  if(!G.road.parked(c)||c.act||!G.acct?.chars?.includes(c))return;
  for(const w of G.acct.chars){
    if(!G.road.parked(w))continue;
    const settle=()=>{
      const j=w.job;
      if(j?.by!==c.id||!j.autoSettle||j.t0+j.T*(j.done+1)>c.t)return;
      changeMaker(c,w,()=>{
        const r=G.RECIPES[j.r],pieces=G.road.jobTick(w,c.t,c)*r.q;
        const order=contractFor(j);
        if(report&&pieces)(report.finished??=[]).push(order?
          w.name+(j.done===j.n?' earned '+order.pay+' copper for '+order.name+'.':' supplied '+j.done+' of '+j.n+' for '+order.name+'.'):
          w.name+' finished '+pieces+' × '+G.t(r.n)+'.');
      });
    };
    const prev=w.job;
    settle();
    if(c.stock?.maker===w.id&&!w.job){
      replenish(c,w,prev?Math.max(idleSince,prev.t0+prev.T*prev.n):c.t);
      settle();
    }
  }
};
// All prices, recipes and gates are authoritative. The client sends only a
// customer key. Older saves used a boolean for the infirmary contract.
G.road.contracts=[
  {key:'clinic',name:'Sister Mara · City infirmary',line:'The next wagon of wounded arrives at dusk.',id:141,quantity:6,pay:96,hunts:3},
  {key:'lamps',name:'Orrin · Night watch',line:'My watch keeps the lamps lit with spells. Mana runs thin before dawn.',id:2,quantity:2,pay:88,hunts:5},
  {key:'supper',name:'Bess · Homecoming supper',line:'There’s a place at the table for everyone who came home.',id:126,quantity:6,pay:24,hunts:8}
];
const contractFor=j=>G.road.contracts.find(o=>o.key===(j.infirmary?'clinic':j.customer));
G.road.customer=(c,key='clinic')=>{
  const o=G.road.contracts.find(x=>x.key===key);
  if(!o||!G.road.parked(c)||c.act||!G.hasAH(L[c.at])||c.done[key]||
    !Object.keys(G.stories||{}).some(z=>c.zones[z]>=o.hunts))return null;
  const r=G.RECIPES[o.id],keep=c.stock?.id===o.id?c.stock.target:0;
  const stock=G.loose(c,r.n),reserve=c.stock&&G.RECIPES[c.stock.id];
  const batches=reserve?Math.max(0,Math.ceil((c.stock.target-G.count(c,reserve.n))/reserve.q)):0;
  const inputs=r.re.map(x=>{
    const held=rawReserve(x.n)+batches*(reserve?.re.find(y=>y.n===x.n)?.c||0);
    return {id:x.n,n:x.c*o.quantity,held,have:G.loose(c,x.n)};
  });
  const cost=inputs.reduce((v,x)=>v+x.n*(G.MATS[x.id]?.buy||G.item(x.id).v),0);
  return {...o,r,stock,keep,inputs,cost,value:G.item(r.n).v*o.quantity,
    canMake:inputs.every(x=>x.have>=x.n+x.held),canDeliver:stock>=o.quantity+keep};
};
G.road.cityBatch=(c,w,key)=>{
  const o=G.road.customer(c,key);
  if(!o||!w||!G.acct.chars.includes(w)||w.at!==c.at||!G.road.parked(w)||!w.done['made:'+o.r.n])
    return 'Choose a local maker who has already made this recipe.';
  if(!o.canMake)return 'Store all ingredients and set aside your company reserve first.';
  const issue=G.road.job(c,w,o.id,o.quantity);
  if(issue)return issue;
  c.done[o.key]='assigned';
  w.job.customer=o.key;
  return '';
};
G.road.supplyCity=(c,key)=>{
  const o=G.road.customer(c,key);
  if(!o?.canDeliver)return 'Bring enough spare stock to the city after keeping your reserve.';
  G.take(c,o.r.n,o.quantity);c.gold+=o.pay;c.done[o.key]=1;
  say(c,o.name+' received '+o.quantity+' × '+G.t(o.r.n)+'.','good',o.pay);
  return '';
};

G.road.job = (c, w, ri0, n) => {
  const r = G.RECIPES[ri0]; if (!r || !Number.isInteger(n) || n < 1) return 'That recipe is not valid.'; if (!G.road.parked(c)) return 'Reach an inn first.'; if (w !== c && !(G.road.parked(w) && G.hasAH(L[w.at]))) return `${w.name} has to be in a city with an auction house.`; if (w.job && w.job.n > w.job.done) return `${w.name} is already busy.`;
  n = Math.min(n, G.road.makeable(c, w, r), 200); if (n < 1) return 'You are missing materials.'; if (w.job) G.road.jobTick(w, c.t, c);
  for (const x of r.re) { const need = x.c * n, have = Math.min(G.count(c, x.n), need); if (have) G.take(c, x.n, have); if (have < need) c.gold -= Math.round(G.MATS[x.n].buy * (need - have)); }
  w.job = {r:ri0, autoSettle:supplyRecipe(r), n, done:0, t0:c.t, T:G.craftTime(w, r) * 3, by:c.id}; return '';
};
// Pays out finished pieces to `to` (whoever is at the inn collecting). Returns how many.
G.road.jobTick = (w, t, to) => {
  const j = w.job; if (!j||j.autoSettle&&j.by!==to.id||G.road.deployed(w)||j.left!=null) return 0; const r = G.RECIPES[j.r], can = t >= j.t0 + j.n * j.T ? j.n : Math.floor((t - j.t0) / j.T), k = can - j.done; if (k <= 0) return 0; j.done = can;
  w.done['made:'+r.n]=1;
  const order=contractFor(j);
  if(order){
    for(let i=0;i<k;i++)G.skillUp(w,r.p,r.sk);
    if(j.done>=j.n){
      w.job=null;
      if(to.done[order.key]==='assigned'){
        to.done[order.key]=1;
        to.gold+=order.pay;
        say(to,w.name+' supplied '+order.name+'. Earned','good',order.pay);
      }
    }
    return k;
  }
  if (r.gear) for (let i = 0; i < k; i++) G.give(to, r.n, 1, 1); else G.give(to, r.n, r.q * k, 1); for (let i = 0; i < k; i++) G.skillUp(w, r.p, r.sk); say(to, `${w === to ? 'You' : w.name} finished ${k > 1 ? k + ' ' : ''}${r.n}.`, 'good'); if (j.done >= j.n) w.job = null; return k;
};
G.road.collect = (A, c, t = c.t) => { let k = 0; if (!G.road.parked(c)) return 0; for (const w of A.chars) if (w.job && (!w.job.autoSettle || w.job.by===c.id) && (w === c || G.road.parked(w))) k += G.road.jobTick(w, t, c); return k; };
{ const s = G.road.start; G.road.start = (c, o) => { if (c.job && c.job.n > c.job.done) return s(c, o) || (c.job.left ??= c.t, ''); return s(c, o); }; }
// Work stops while its crafter is on the road and picks up when they are back in town
G.road.resume = (c,now=c.t) => { if (c.job?.left != null && G.road.parked(c)) { c.job.t0 += now - c.job.left; delete c.job.left; } };

// Post between your own characters: both have to be at an inn
G.road.mail = (from, to, {bag = {}, gold = 0}) => {
  if (from === to) return 'Choose another character.'; for (const c of [from, to]) if (!G.road.parked(c)) return `${c.name} has to be at an inn.`; if (!Number.isInteger(gold) || gold < 0 || from.gold < gold) return 'Not enough gold.';
  for (const id in bag) if (!(bag[id] > 0) || G.loose(from, id) < bag[id]) return 'You do not have that to send.'; from.gold -= gold; to.gold += gold; for (const id in bag) { G.take(from, id, bag[id]); G.give(to, id, bag[id], 1); } return '';
};
G.road.slots = A => Math.min(3, 1 + (A.slots || 0));
G.road.recruit = (A,c)=>{
  if(!G.road.parked(c)||c.act||G.road.slots(A)!==1||!G.road.earnedSeat(c))return 'Master a protected patrol and return to the inn first.';
  A.slots=1;
  return '';
};
G.road.buySlot = (A, c) => { if(G.road.slots(A)===1&&G.road.earnedSeat(c))return G.road.recruit(A,c); const k = G.road.slots(A), cost = K.slots[k]; if (!cost) return 'You already have every character slot.'; if (!G.road.parked(c)) return 'Reach an inn first.'; if (c.gold < cost) return 'You do not have enough gold.'; c.gold -= cost; A.slots = k; return ''; };
}
