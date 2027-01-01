// The simulation. No DOM, no network: runs the same in the browser, offline catch-up and Node tests.
//
// Effect keys (used by talents, racials, gear, buffs):
//  flat stats: str agi sta int spi armor ap sp heal mp5 def flathp hpflat wdmg; percent stats: pstr pagi psta pint pspi pap psp hp pmana armorp
//  percent: crit scrit hit shit haste dodge parry block dr dmg phys d.<school> dot cdm scdm vs.<type> speed wand oh two shdmg pet lone
//  per ability: ab.<name> % damage, abc.<name> % crit, cost.<name> % cost, rcost.<name> flat cost, cd./cdp./ct./dur.
//  everything else is a one-off mechanic, handled where it is read below.
{
const G = globalThis.WI;
const R = Math.random, rnd = (a, b) => a + R() * (b - a), ri = (a, b) => Math.floor(rnd(a, b + 1)), clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const pick = a => a[Math.floor(R() * a.length)];
G.util = {rnd, ri, clamp, pick};

// ---------- tables ----------
// XP to next level, levels 1-59 (4,084,700 in total)
G.XP = [0,400,900,1400,2100,2800,3600,4500,5400,6500,7600,8800,10100,11400,12900,14400,16000,17700,19400,21300,23200,25200,27300,29400,31700,34000,36400,38900,41400,44300,47400,50800,54500,58600,62800,67100,71600,76100,80800,85700,90700,95800,101000,106300,111800,117500,123200,129100,135100,141200,147500,153900,160400,167100,173900,180800,187900,195000,202300,209800];
const lerpT = (t, x) => { for (let i = 1; i < t.length; i++) if (x <= t[i][0]) { const [a, b] = t[i - 1], [c, d] = t[i]; return b + (d - b) * (x - a) / (c - a); } return t[t.length - 1][1]; };
const MHP = [[1,42],[5,102],[10,198],[15,328],[20,484],[25,712],[30,1002],[35,1342],[40,1752],[45,2215],[50,2672],[55,3100],[60,3700],[63,4100]];
const MDPS = [[1,1.3],[5,4],[10,8.5],[15,13],[20,19],[25,26],[30,34],[35,43],[40,53],[45,64],[50,76],[55,90],[60,105],[63,115]];
const ZD = l => l < 8 ? 5 : l < 10 ? 6 : l < 12 ? 7 : l < 16 ? 8 : l < 20 ? 9 : l < 30 ? 11 : l < 40 ? 12 : l < 45 ? 13 : l < 50 ? 14 : l < 55 ? 15 : l < 60 ? 16 : 17;
const gray = l => l < 6 ? 0 : l < 40 ? l - 5 - Math.floor(l / 10) : l < 60 ? l - 1 - Math.floor(l / 5) : l - 9;
G.mobXP = (L, m) => { const b = 45 + 5 * L; return m >= L ? Math.round(b * (1 + .05 * Math.min(4, m - L))) : m <= gray(L) ? 0 : Math.round(b * (1 - (L - m) / ZD(L))); };
// Hit table by how far the target is above you: miss, spell miss, dodge, parry, glancing chance, glancing damage
const TAB = d => d >= 3 ? [8,17,6.5,14,40,.65] : d === 2 ? [6,6,6,6,30,.85] : d === 1 ? [5.5,5,5.5,5.5,20,.93] : [Math.max(1, 5 + d * .4), Math.max(1, 4 + d), Math.max(2, 5 + d * .3), Math.max(2, 5 + d * .3), 10, .95];
G.HITTAB = TAB;
const armorDR = (a, lvl) => Math.min(.75, a / (a + 400 + 85 * lvl));

// ---------- effects ----------
const fxCache = {};
G.parseFx = s => fxCache[s] || (fxCache[s] = Object.fromEntries((s || '').split(',').filter(x => x && x !== 'learn').map(x => { const i = x.lastIndexOf('='); return [x.slice(0, i), +x.slice(i + 1)]; })));
const addFx = (b, fx, m = 1) => { for (const k in fx) b[k] = (b[k] || 0) + fx[k] * m; };

// ---------- characters ----------
// Bound bag pockets travel with the character, independently of the
// loot bag that changes hands on death and the chest left at the inn.
G.tools=Object.freeze({Mining:'Mining Pick',Skinning:'Skinning Knife'});
G.restoreKit=c=>{
  if(c.kit)return;
  c.kit={Hearthstone:1};
  for(const [p,id] of Object.entries(G.tools))if(c.prof?.[p])c.kit[id]=1;
};
G.toolNeeded=(c,p)=>Object.hasOwn(G.tools,p)&&c.kit?.[G.tools[p]]!==1?G.tools[p]:'';
G.packTool=(c,p,carry)=>{
  if(!G.road.parked(c))return 'Reach an inn first.';
  if(!Object.hasOwn(G.tools,p)||!c.prof[p]||typeof carry!=='boolean')return 'Choose a learned profession.';
  if(carry)c.kit[G.tools[p]]=1;
  else{
    delete c.kit[G.tools[p]];
    if(c.duty?.goal===p)Object.assign(c.duty,{goal:'quests',place:null,again:0});
    if(c.act?.t==='node'&&G.NODES[c.act.i]?.p===p)G.setAct(c,null);
  }
  return '';
};
G.newChar = (name, sur, race, cls) => {
  const f = G.RACES[race].f;
  const c = {id:Math.random().toString(36).slice(2, 10), name, sur, race, cls, f, spec:0, lvl:1, xp:0, rest:0, gold:0, eq:{}, ench:{}, bag:{}, bags:[], tal:[{}, {}], ts:0, prof:{Cooking:{s:1,cap:75}, 'First Aid':{s:1,cap:75}, Fishing:{s:1,cap:75}},
    zones:{}, act:null, buff:{}, camp:null, campcd:0, locks:{}, done:{}, honor:0, rep:0, favor:0, perks:{}, rot:{}, log:[], st:{kills:0, deaths:0, quests:0, dung:0, played:0, wins:0, bg:0}, mount:0, dual:0, respec:0, t:0, set:{loot:'keep', food:'', elixir:'', potion:'', tank:0}};
  G.restoreKit(c);
  const w = {warrior:'s',paladin:'M',hunter:'a',rogue:'d',priest:'m',shaman:'m',mage:'T',warlock:'d',druid:'T'}[cls];
  c.eq.mh = `g/${w}/-/3/0/1`; c.eq.ch = `g/ch/${cls === 'warrior' || cls === 'paladin' ? 'm' : /rogue|hunter|druid|shaman/.test(cls) ? 'l' : 'c'}/3/6/1`;
  if (cls === 'hunter') c.eq.rg = 'g/ra/-/3/1/1';
  if (/mage|priest|warlock/.test(cls)) c.eq.rg = 'g/wa2/-/4/3/1';
  return c;
};
G.spec = c => G.SPECS[c.cls][c.spec] || G.SPECS[c.cls][0];
G.weights = c => G.parseFx(G.spec(c).w);
// Fight inputs are derived from the character, never from the editable rotation.
// Copy ranks so a replay keeps the original training after a respec.
// Character time continues outside combat. Simulation and replay clocks start at zero.
// Idle hunts use ability IDs. Share the same absolute deadlines for equivalent
// moves, including families such as shocks. Other battle timers have their own keys.
const sharedTimers = {
  n_4861:'triumphantblow', n_6472:'charge', n_4862:'heavyblow', n_4857:'overwhelm', n_4868:'spinningblades', n_4859:'payback', n_4866:'berserkfury', n_4858:'boilingblood', n_4860:'raiseshield', n_4873:'ironbulwark', n_4872:'abandon', n_4869:'grievousstrike', n_4864:'impalingthrust', n_4870:'bloodluststrike', n_4867:'deathoath', n_4865:'wildswings', n_4871:'shieldcrush', n_5028:'finalstand',
  n_4876:'judge', n_4877:'sacredstrike', n_4878:'hallowedground', n_4879:'banishevil', n_4880:'hammerreckoning', n_6387:'bubble', n_4881:'sacredjolt', n_5045:'blessedfavor', n_5060:'knightbulwark', n_4882:'swiftverdict', n_4883:'sacredshield',
  n_4888:'arcane', n_4889:'multi', n_4890:'steadyshot', n_4895:'talonstrike', n_4896:'weaselbite', n_4898:'trap', n_4892:'quickdraw', n_4894:'beastfury', n_4893:'hawk', n_4891:'longshot', n_4897:'runningkick',
  n_4902:'shiv', n_4914:'sidestep', n_4913:'iceveins', n_4911:'racingpulse', n_4912:'stormblades', n_4906:'riposte', n_4904:'phantomstrike', n_4915:'markedgrave',
  n_6553:'mindcontrol', n_4920:'raveningplague', n_4918:'mindspike', n_4921:'death', n_4922:'sacredflame', n_4926:'wordwarding', n_4923:'contrition', n_4929:'surgepower', n_5201:'travelingprayer',
  n_4934:'shock', n_4935:'shock', n_4936:'chain', n_6428:'clingingearthtotem', n_6432:'burningtotem', n_4939:'commandlightning', n_4937:'storm', n_4938:'whirlpoolbolt', n_4940:'furyseer', n_4942:'healingcurrent', n_5255:'manatide',
  n_4948:'blast', n_4958:'drawmana', n_4951:'arcanefury', n_4957:'arcanemight', n_4956:'ignition', n_4952:'blast', n_4955:'barrier',
  n_4970:'spiritflame', n_4969:'torture', n_4966:'burn', n_4967:'burstflame',
  n_4987:'tigerhunger', n_4991:'enrage', n_4992:'bark', n_4990:'feralbite',
  pot:'potion', beguile:'beguile', forbear:'forbear'
};
const raceTimer = {dwarf:'stoneskin',elf:'moonlight',gnome:'brightidea',skyhigh:'readley',orc:'bloodwrath',horned:'wartremor',troll:'battletrance'};
const battleKey = (c,k) => k==='race' ? raceTimer[c.race] : k.startsWith('battle.') ? k.slice(7) : sharedTimers[k];
G.combatCooldowns = (c,now=c.t) => {
  const cd={};
  for(const [k,end] of Object.entries(c.cds||{})){
    const key=battleKey(c,k);
    if(key && Number.isFinite(end) && end>now)cd[key]=Math.max(cd[key]||0,end-now);
  }
  return cd;
};
G.finishCooldowns = (c,remaining,at=c.t) => {
  if(!remaining)return;
  const timers=c.cds ||= {};
  for(const k of Object.keys(timers))if(battleKey(c,k))delete timers[k];
  const pending=new Set(Object.keys(remaining).filter(k=>Number.isFinite(remaining[k])&&remaining[k]>0));
  for(const [id,key] of Object.entries({...sharedTimers,race:raceTimer[c.race]})){
    if(key && remaining[key]>0 && Number.isFinite(remaining[key])){
      timers[id]=at+remaining[key];
      pending.delete(key);
    }
  }
  for(const key of pending)timers['battle.'+key]=at+remaining[key];
};
G.training = c => {
  const {mh, oh} = G.cur(c).eq;
  return {cd:G.combatCooldowns(c), tal:{...c.tal[c.ts]}, shield:oh?.slot === 'sd', weapon:mh?.wt || ''};
};
G.talRank = (c, n) => c.tal[c.ts][n] || 0;
G.knows = (c, a) => { const l1 = +a.r.split(':')[0]; return c.lvl >= l1 && (!a.tal || G.talRank(c, a.n) > 0); };
G.talPoints = c => { const start = 10 - (c.perks.n_5404 || 0); return Math.min(51, Math.max(0, c.lvl - start + 1)); };
G.talSpent = c => Object.values(c.tal[c.ts]).reduce((a, b) => a + b, 0);
G.treeSpent = (c, i, t = c.tal[c.ts]) => G.TREES[c.cls][i].t.reduce((a, x) => a + (t[x.n] || 0), 0);
G.canTalent = (c, i, x) => G.talSpent(c) < G.talPoints(c) && (c.tal[c.ts][x.n] || 0) < x.max && G.treeSpent(c, i) >= (x.row - 1) * 5;
G.autoTalents = c => { // spend free points down the tree matching the spec
  const ti = c.cls === 'druid' ? [0, 1, 1, 2][c.spec] : c.spec, order = [ti, (ti + 1) % 3, (ti + 2) % 3];
  let guard = 0;
  while (G.talSpent(c) < G.talPoints(c) && guard++ < 80) {
    let did = 0;
    for (const i of order) {
      const opts = G.TREES[c.cls][i].t.filter(x => G.canTalent(c, i, x));
      const need = G.TREES[c.cls][i].t.filter(x => x.fx === 'learn' && !(c.tal[c.ts][x.n]));
      const o = opts.find(x => x.fx === 'learn') || opts.filter(x => x.fx).sort((a, b) => b.row - a.row)[0] || (need.length ? opts[0] : 0);
      if (o) { c.tal[c.ts][o.n] = (c.tal[c.ts][o.n] || 0) + 1; did = 1; break; }
    }
    if (!did) break;
  }
};
G.rotation = c => { const def = G.spec(c).rot, k = c.cls + c.spec, own = c.rot[k]; if (!own) return def.map(n => ({n, on:1})); return own.concat(def.filter(n => !own.some(x => x.n === n)).map(n => ({n, on:1}))); };
const rank = (a, lvl) => { if (!a._r) a._r = a.r.split(',').map(x => x.split(':').map(Number)); if (a.m && !a._m) a._m = a.m.split(',').map(x => x.split(':').map(Number)); let v = 0, m = 0; for (const [l, d] of a._r) if (lvl >= l) v = d; if (a._m) for (const [l, d] of a._m) if (lvl >= l) m = d; return [v, m]; };
G.abilityRank = rank;

// Beast tracks come from settled outdoor kills, in either fight engine. A matching
// family gives its trail immediately. Other beasts also help in regions without one.
G.trailNeed = {wolf:0, cat:5, bear:10};
G.canTame = (c, kind) => c.cls === 'hunter' && Object.hasOwn(G.trailNeed, kind) &&
  (kind === 'wolf' || c.lvl >= 10 && (!!c.tamed?.[kind] || !!c.beastTrails?.[kind] || (c.beastTrails?.count || 0) >= G.trailNeed[kind]));
const tracks = (c, m) => {
  if (c.cls !== 'hunter' || m.type !== 'Beast') return;
  const t = c.beastTrails ||= {count:0}, kind = G.LOOKS[m.model || m.n]?.[0];
  t.count = Math.min(10, t.count + 1);
  if (kind === 'cat' || kind === 'bear') t[kind] = 1;
};
G.savePlan = (c, plan) => {
  const pet = plan?.pet;
  if (c.cls === 'hunter' && pet && !G.canTame(c, pet)) return 'Reach level 10 and follow that beast’s trail first.';
  if (c.cls === 'hunter' && pet && pet !== 'wolf') (c.tamed ||= {})[pet] = 1;
  if (plan) c.plan = plan; else delete c.plan;
  c._d = 1;
  return '';
};
const demonTraining = {n_5319:'imp', n_5323:'voidguard', n_5326:'succubus', n_5331:'spellhound'};
const petProfile = { // damage, chance to distract the main target and another attacker
  wolf:[1, .62, .25], cat:[1.25, .42, 0], bear:[.75, .72, .45],
  spellhound:[.9, .55, .15], succubus:[1.2, .42, .1], voidguard:[.7, .72, .45], imp:[1, .25, 0]
};
const selectedPet = c => {
  const k = c.plan?.pet;
  if (c.cls === 'hunter') {
    if (c.lvl < 10 || G.talRank(c, 'n_5104')) return null;
    return k && G.canTame(c, k) ? k : 'wolf';
  }
  if (c.cls === 'warlock' && c.lvl >= 4) return ['spellhound', 'succubus', 'voidguard', 'imp'].includes(k) ? k : c.spec === 2 ? 'succubus' : 'spellhound';
  return null;
};
G.companion = c => G.cur(c).petKind;

// Utility talents whose real-time effects (distance, threat and control) need a
// separate interpretation in the fast simulation. Values here are full ranks.
// These stay outside generated data and do not reorder automatic point spending.
G.utilityTalents = {
  n_5007:['approach=.6','Delay the first incoming swing by 0.6s.','Hamstring can root for 5s.'],
  n_5013:['hold=2','Keep the first extra enemy back for 2s longer.','Howl costs 5 less Rage.'],
  n_5027:['pullrage=6','Start with 6 more Rage.','Ground Slam costs 6 less Rage.'],
  n_5030:['parry=2','Gain 2% parry.','Disarm recovers 20s sooner.'],
  n_5032:['rcost.n_4855=3','Valiant Blow costs 3 less Rage.','Break Armor costs 3 less Rage.'],
  n_5058:['dr=2','Take 2% less damage.','Freedom and Warding Blessing recover 20% sooner.'],
  n_5064:['hold=1','Hold off the first extra enemy for 1s longer.','Stuns last 20% less.'],
  n_5073:['dr=2','Take 2% less damage.','Fear lasts 30% less.'],
  n_5086:['pet=5','Your pet deals 5% more damage.','Your pet recovers from control 40% sooner.'],
  n_5115:['approach=.8','Delay the first incoming swing by 0.8s.','Clip Wings has a 20% chance to root.'],
  n_5131:['rcost.n_4908=10','Disembowel costs 10 less Energy.','Find the Gap costs 10 less Energy.'],
  n_5155:['approach=.9','Delay the first incoming swing by 0.9s.','Stealth attacks cost 6 less Energy.'],
  n_5157:['pullcp=2','Begin with one extra combo point per rank.','Low Blow and Strangle Wire cost 20 less Energy.'],
  n_5160:['hold=2','Hold off the first extra enemy for 2s longer.','Knock Out and Blinding Dust cost half.'],
  n_5164:['dodge=2','Gain 2% dodge.','Disappear and Blinding Dust recover 90s sooner.'],
  n_5172:['approach=1','Delay the first incoming swing by 1s.','Reduce pushback when taking a hit by 30%.'],
  n_5181:['mp5p=.5','Recover 0.5% Mana every 5s in combat.','Sear Mana casts 1s faster.'],
  n_5193:['approach=.8','Delay the first incoming swing by 0.8s.','Gain 20% range on targeted Holy spells.'],
  n_5198:['heal=5','Increase healing by 5%.','Heal for 15% more below a quarter health.'],
  n_5247:['approach=.6','Delay the first incoming swing by 0.6s.','Reduce pushback when taking a hit by 15%.'],
  n_5265:['approach=.8','Delay the first incoming swing by 0.8s.','Gain 6 yards on targeted Arcane spells.'],
  n_5279:['aoe=5','Deal 5% more damage while outnumbered.','Pillar of Fire gains 15% critical chance.'],
  n_5295:['hold=2','Hold off the first extra enemy for 2s longer.','Ice Storm slows for 2s longer.'],
  n_5299:['d.Frost=4','Deal 4% more Frost damage.','Freezing Breath deals 35% more damage.'],
  n_5327:['','Your demon attacks 0.8s sooner.','Your demon attacks 0.6s sooner and returns 4s faster after an offering.'],
  n_5329:['','Your demon attacks after 0.1s.','Your demon attacks after 0.1s and returns 1s after an offering.'],
  n_5358:['rootAdds=2','Hold back two more arrivals.','Roots catches two additional nearby creatures.'],
  n_5372:['rcost.n_4985=8','Savage Jaws costs 8 less Energy.','Savage Jaws costs 8 less Energy.'],
  n_5383:['rcost.n_4982=3,rcost.n_4988=3','Claw and Maul cost 3 less.','Shifting costs 30% less Mana.'],
  n_5384:['approach=.9','Delay the first incoming swing by 0.9s.','Reduce pushback when taking a hit by 30%.']
};

// ---------- character sheet ----------
G.sheet = (c, now = c.t) => {
  const C = G.CLASSES[c.cls], S = G.spec(c), L = c.lvl, b = {};
  const f = ((L - 1) / 59) ** 1.1, keys = ['str','agi','sta','int','spi'];
  keys.forEach((k, i) => b[k] = C.s1[i] + (C.s60[i] - C.s1[i]) * f);
  addFx(b, G.parseFx(G.RACES[c.race].fx));
  let il = 0; const eq = {};
  for (const p of G.POS) { const it = c.eq[p] && G.item(c.eq[p]); if (!it) continue; eq[p] = it; il += it.il * (it.two ? 2 : 1); for (const k in it.st) { if (k === 'crit' || k === 'hit') b['s' + k] = (b['s' + k] || 0) + it.st[k]; b[k] = (b[k] || 0) + it.st[k]; } if (c.ench[p]) { const e = G.CONS[c.ench[p]]; if (e) addFx(b, e.fx); } }
  const chosen = selectedPet(c);
  for (const t of G.TREES[c.cls]) for (const x of t.t) { const r = c.tal[c.ts][x.n]; if (r && (!demonTraining[x.n] || chosen === demonTraining[x.n])) addFx(b, G.parseFx(x.fx || G.utilityTalents[x.n]?.[0]), r / x.max); }
  const perk = {}; for (const p of G.PERKS) { const r = c.perks[p.n]; if (r) addFx(perk, G.parseFx(p.fx), r / p.max); }
  for (const k of ['speed','ghost']) if (perk[k]) b[k] = (b[k] || 0) + perk[k];
  for (const k of ['food','elixir','flask']) { const u = c.buff[k]; if (u && u.until > now && G.CONS[u.n]) { addFx(b, G.CONS[u.n].fx); if (G.CONS[u.n].fx.crit) b.scrit = (b.scrit || 0) + G.CONS[u.n].fx.crit; } }
  if (c.camp && c.camp.until > now) for (const o of c.camp.obj) addFx(b, G.CAMPFX[o](L));
  // self-buffs that last the whole session are treated as always up
  const known = [], excl = {}; let form = '', owl = false, offered = false;
  for (const {n, on} of G.rotation(c)) { const a = G.ABIL[c.cls][n]; if (!a || !on || !G.knows(c, a)) continue; if (a.shield && !(eq.oh && eq.oh.slot === 'sd')) continue; if (a.dagger && !(eq.mh && eq.mh.slot === 'd')) continue;
    if (a.n === 'n_4981') owl = true;
    if (a.n === 'n_4971') { offered = true; continue; }
    if (a.k === 'b' && a.dur >= 600) { if (a.excl) { if (excl[a.excl]) continue; excl[a.excl] = 1; } addFx(b, G.parseFx(a.fx)); if (a.fxr) addFx(b, {[a.fxr]:rank(a, L)[0] * (a.excl === 'imb' && a.fxr === 'ap' ? 1 + (b.imb || 0) / 100 : 1)}); }
    else { if (a.excl) { if (excl[a.excl]) continue; excl[a.excl] = 1; } known.push(a); } }
  if (S.form && L >= S.form) form = S.auto;
  const petKind = offered && !G.talRank(c, 'n_5335') ? null : chosen;
  if (offered && chosen) addFx(b, {imp:{'d.Fire':15}, succubus:{'d.Shadow':15}, voidguard:{hregen:1}, spellhound:{mp5p:2}}[chosen]);
  if (petKind === 'bear') addFx(b, {dr:8});
  if (offered && !petKind && G.talRank(c, 'n_5332')) addFx(b, {dr:-20, dmg:-3});
  const g = k => b[k] || 0;
  for (const k of keys) b[k] *= 1 + (g('p' + k) + (form === 'bear' && k === 'sta' ? g('fsta') + 25 : 0) + (form === 'cat' && k === 'str' ? g('fstr') : 0)) / 100;
  const pow = L => .12 + .88 * L / 60, i60 = (x, y) => x + (y - x) * f;
  const s = {c, cls:c.cls, lvl:L, b, eq, S, form, known, perk, petKind, offered, shape:form || (owl ? 'owlform' : null)};
  s.int = b.int; s.spi = b.spi;
  s.hp = Math.round((i60(...C.hp) + Math.min(20, b.sta) + Math.max(0, b.sta - 20) * 10 + g('flathp') + g('hpflat')) * (1 + g('hp') / 100));
  s.res = form === 'cat' ? 'energy' : form === 'bear' ? 'rage' : C.res;
  s.mana = C.res === 'mana' ? Math.round((i60(...C.mp) + Math.min(20, b.int) + Math.max(0, b.int - 20) * 15) * (1 + g('pmana') / 100)) : 0;
  const ranged = S.auto === 'ranged', caster = /wand|staff|shieldc/.test(S.auto) || S.role === 'heal';
  s.ranged = ranged; s.caster = caster;
  const ac = ranged ? C.rap : form ? [2, form === 'cat' ? 1 : 0, 1.5] : C.ap;
  s.ap = Math.max(0, (ac[0] * b.str + ac[1] * b.agi + ac[2] * L - 20 * (L / 60) + g('ap') + (ranged ? g('rap') : 0) + g('apint') / 100 * b.int + g('aplvl') * L) * (1 + g('pap') / 100));
  s.sp = (g('sp') + g('spint') / 100 * b.int + g('spspi') / 100 * b.spi + g('splvl') / 100 * L) * (1 + g('psp') / 100);
  s.healp = g('sp') + g('heal') * 0 + (Object.values(eq).reduce((a, it) => a + (it.st.heal || 0), 0)) + g('healspi') / 100 * b.spi;
  s.healm = 1 + (g('heal') - Object.values(eq).reduce((a, it) => a + (it.st.heal || 0), 0)) / 100;
  s.crit = 4 + b.agi / (C.agi * pow(L)) + g('crit'); s.scrit = 3 + b.int / (60 * pow(L)) + g('scrit');
  s.hit = g('hit'); s.shit = g('shit'); s.haste = g('haste');
  s.dodge = (c.cls === 'rogue' ? 3 : 1) + b.agi / (C.agi * pow(L)) * (c.cls === 'hunter' ? 1.5 : 1) + g('dodge') + g('def') * .04;
  s.parry = /warrior|paladin|rogue|hunter/.test(c.cls) ? 5 + g('parry') + g('def') * .04 : g('parry');
  const sh = eq.oh && eq.oh.slot === 'sd'; s.shield = sh;
  s.block = sh ? 5 + g('block') + g('def') * .04 : 0; s.bv = sh ? (eq.oh.bv + b.str / 20) * (1 + g('blockv') / 100) : 0;
  let gearArmor = Object.values(eq).reduce((a, it) => a + (it.st.armor || 0), 0);
  const armMul = form === 'bear' ? (L < 40 ? 1.8 : 3.6) : 1; // the owl form's bonus arrives through `armor`
  s.armor = Math.round(gearArmor * armMul * (1 + g('armorp') / 100) + (g('armor') - gearArmor) + b.agi * 2 + g('armorint') / 100 * b.int + (form ? g('armorlvl') * L : 0));
  if (owl) s.armor += Math.round(gearArmor * 3.6) - 360;
  s.dr = g('dr');
  // weapons
  const W = (it, sp) => it && it.dps ? {min:it.min + g('wdmg'), max:it.max + g('wdmg'), spd:it.spd, it} : sp;
  const fist = {min:1 + L * .4, max:2 + L * .5, spd:2};
  if (form) { const d = (4 + L * .8) + (eq.mh && eq.mh.dps ? eq.mh.dps * .45 : 0), sp = form === 'cat' ? 1 : 2.5; s.mh = {min:d * sp * .85, max:d * sp * 1.15, spd:sp}; }
  else s.mh = W(eq.mh, fist);
  s.oh = !form && eq.oh && eq.oh.mel ? W(eq.oh) : null;
  s.rg = W(eq.rg, null);
  if (eq.mh && eq.mh.two) addFx(b, {phys:g('two')});
  if (sh) addFx(b, {phys:g('shdmg')});
  if (g('lone')) addFx(b, {dmg:g('lone')});
  s.pet = petKind ? S.pet * petProfile[petKind][0] : 0;
  s.petdps = s.pet * (2 + L * .75 + L * L * .009 + s.ap * .03 + s.sp * .09) * (1 + g('pet') / 100);
  s.regenOOC = (C.reg[0] + b.spi * C.reg[1] * 1.1) / 2; s.regenC = s.regenOOC * Math.min(100, g('regen')) / 100 + g('mp5') / 5 + g('mp5p') / 100 * s.mana / 5;
  s.ilvl = Math.round(il / 17 * 10) / 10;
  s.speed = g('speed') + (c.mount === 2 ? 55 : c.mount === 1 ? 35 : 0);
  return s;
};

// ---------- item value ----------
G.score = (c, it, w = G.weights(c)) => {
  if (!it || !it.slot) return 0;
  const S = G.spec(c), au = S.auto; let v = 0;
  for (const k in it.st) v += it.st[k] * (w[k] || 0);
  if (it.dps) {
    if (it.wt === 'wand') v += it.dps * (S.role === 'dps' || S.role === 'heal' ? 2 : 0);
    else if (it.wt === 'bow' || it.wt === 'gun') v += it.dps * (au === 'ranged' ? 14 : .3);
    else { v += it.dps * (au === 'ranged' ? .3 : w.dps || 0);
      if (au === 'dagger') v *= it.slot === 'd' ? 1.25 : .7;
      if (au === '2h') v *= it.two ? 1 : .62;
      if (it.two && /shield|dw|dagger/.test(au)) v *= .5; }
  }
  if (it.slot === 'sd') v += (it.bv || 0) * (w.block || 0) * .3 + (au === 'shield' ? 50 : 0);
  return v;
};
const POSFOR = it => it.slot === 'fi' ? ['fi1','fi2'] : it.slot === 'tr' ? ['tr1','tr2'] : it.mel ? (it.two ? ['mh'] : ['mh','oh']) : it.slot === 'sd' || it.slot === 'of' ? ['oh'] : it.dps ? ['rg'] : [it.slot];
G.canDW = c => c.cls === 'rogue' ? c.lvl >= 10 : /warrior|hunter/.test(c.cls) && c.lvl >= 20;
// Best position and how much better it is than what is worn there
G.upgrade = (c, id) => {
  const it = G.item(id); if (!G.isGear(it) || !G.usable(c.cls, c.lvl, it)) return null;
  const mine = G.score(c, it), sc = p => c.eq[p] ? G.score(c, G.item(c.eq[p])) : 0;
  let best = null;
  for (const p of POSFOR(it)) {
    if (p === 'oh' && it.mel && (!G.canDW(c) || !/dw|dagger/.test(G.spec(c).auto))) continue;
    let old = sc(p); const mh = c.eq.mh && G.item(c.eq.mh);
    if (it.two) old += sc('oh'); else if (p === 'oh' && mh && mh.two) old = sc('mh') - 0;
    const val = p === 'oh' && it.mel ? mine * .5 : mine; if (p === 'oh' && it.mel) old *= .5;
    const d = p === 'oh' && mh && mh.two ? val - old * 1.2 : val - old;
    if (!best || d > best.d) best = {p, d, old, val};
  }
  return best && {...best, pct:best.old > 0 ? best.d / best.old * 100 : 100, can:c.lvl >= it.req};
};
G.gearComparison = (c,it,pos) => {
  const slots = [pos];
  if (it.two) slots.push('oh');
  else if (pos === 'oh' && c.eq.mh && G.item(c.eq.mh).two) slots.push('mh');
  return slots.filter(p=>c.eq[p]).map(p=>({id:c.eq[p], enchant:c.ench[p]}));
};
G.equip = (c, id, pos) => {
  const it = G.item(id); if (!it || !c.bag[id] || c.lvl < it.req || !G.usable(c.cls, c.lvl, it)) return false;
  const p = pos || (G.upgrade(c, id) || {p:POSFOR(it)[0]}).p;
  if (p === 'oh' && it.mel && !G.canDW(c)) return false;
  G.take(c, id, 1);
  const off = q => { if (c.eq[q]) { G.give(c, c.eq[q], 1, 1); delete c.eq[q]; delete c.ench[q]; } };
  off(p); if (it.two) off('oh'); if (p === 'oh') { const mh = c.eq.mh && G.item(c.eq.mh); if (mh && mh.two) off('mh'); }
  c.eq[p] = id; if (it.q >= 2) (c.sb = c.sb || {})[id] = 1; c._d = 1; return true; // sb: soulbound, cannot be traded
};
G.unequip = (c, p) => { if (!c.eq[p]) return; G.give(c, c.eq[p], 1, 1); delete c.eq[p]; delete c.ench[p]; c._d = 1; };

// ---------- bags ----------
G.slots = c => 16 + c.bags.reduce((a, n) => a + (G.CONS[n] ? G.CONS[n].slots : 0), 0);
G.used = c => { let n = 0; for (const id in c.bag) { const it = G.item(id); if (it && !it.mat) n += it.slot ? c.bag[id] : Math.ceil(c.bag[id] / 20); } return n; };
G.count = (c, id) => c.bag[id] || 0;
G.take = (c, id, n) => { if (!(n >= 0) || (c.bag[id] || 0) < n) return false; c.bag[id] -= n; if (c.bag[id] <= 0) delete c.bag[id]; return true; };
// force: never bounce (used when unequipping or buying)
// One record per encounter. Keep it open until road bonuses have been applied.
// Never infer gear from a bag diff: an equipped drop puts the old item there.
const beginDrop = (c, name, level, boss = false) => {
  c._drop = {name, level, boss, t:c.t, gold:c.gold, xp:c.ses.xp, rows:[]};
};
const finishDrop = G.finishDrop = c => {
  const d = c._drop;
  delete c._drop;
  d.gold = c.gold - d.gold;
  d.xp = c.ses.xp - d.xp;
  d.rows = d.rows.filter(r => r.n > 0);
  d.rows.sort((a,b) => !!a.lost - !!b.lost || G.item(b.id).q - G.item(a.id).q);
  // The delta protocol can append to log arrays without sending them again.
  const history = (c.drops ||= {log:[]}).log;
  history.push(d);
  if (history.length > 20) history.shift();
  if (c.trip && d.rows.some(r => !r.lost && G.isGear(G.item(r.id)))) {
    const gear = (c.trip.finds ||= []);
    gear.push(d);
    if (gear.length > 12) gear.shift();
  }
};
G.give = (c, id, n = 1, force) => {
  const it = G.item(id); if (!it || !(n > 0)) return false; // a missing number must never end up in a bag
  if (!force && !it.mat && !(id in c.bag && !it.slot) && G.used(c) >= G.slots(c)) { c.gold += it.v * n; G.log(c, `Bags full: sold ${it.n} for`, 'warn', it.v * n); return false; }
  if (it.mat && c._drop && !force) {
    const rows = c._drop.rows, row = rows.find(r => r.id === id);
    if (row) row.n += n; else rows.push({id, n});
  }
  c.bag[id] = (c.bag[id] || 0) + n; return true;
};
G.log = (c, m, k = '', gold, id) => { c.log.push({t:c.t, m, k, g:gold || 0, id}); if (c.log.length > 60) c.log.splice(0, c.log.length - 60); };
// Loot that arrived while playing: keep upgrades, follow the player's rule for the rest
G.loot = (c, id, how) => {
  const it = G.item(id); c.ses && (c.ses.loot[id] = (c.ses.loot[id] || 0) + 1);
  if (G.isGear(it)) {
    const u = G.upgrade(c, id), up = u && u.pct > 1;
    const row = {id, n:1, outcome:'Kept'};
    if (c._drop) {
      c._drop.rows.push(row);
      if (up && u.can) {
        // Snapshot the original comparison even when auto-equip is disabled.
        row.compare = G.gearComparison(c,it,u.p);
        row.up = !row.compare.length ? 'New slot' : u.old ? Math.round(u.pct) : 'Upgrade';
      }
      if (how) row.source = how.replace(/:$/, '');
    }
    G.log(c, how || 'You receive loot:', 'loot', 0, id);
    if (up && u.can && c.set.auto !== 0) { const old = c.eq[u.p]; row.outcome = 'Equipped'; row.old = old; c.bag[id] = (c.bag[id] || 0) + 1; G.equip(c, id, u.p); if (old && c.soul !== old && G.used(c) > G.slots(c) && G.take(c, old, 1)) { c.gold += G.item(old).v; row.oldSold = true; } return; }
    // Keep the once-per-character reward even if the boss filled the last slot.
    if (id===G.PARACHUTE) { G.give(c,id,1,true); return; }
    if (it.q >= 3 && c.duty?.returnOn === 'rare' && c._drop) {
      if (!G.give(c, id, 1)) row.outcome = 'Sold · bags full'; return;
    }
    if (!up && it.q <= 2 && c.set.loot === 'vendor') { row.outcome = 'Sold'; c.gold += it.v; return; }
    if (!up && it.q <= 3 && c.set.loot === 'de' && c.prof.Enchanting && it.q >= 2) { row.outcome = 'Disenchanted'; const [m, n] = G.disenchant(it); G.give(c, m, n); G.skillUp(c, 'Enchanting', 1); return; }
    if (!G.give(c, id, 1)) row.outcome = 'Sold · bags full';
    return;
  }
  G.give(c, id, 1);
};

// ---------- progression ----------
G.addXP = (c, x, kill) => {
  if (c.lvl >= 60 || x <= 0) return 0;
  if (kill) { if (c.buff.food && c.buff.food.until > c.t) x *= 1.05; if (c.rest > 0) { const r = Math.min(c.rest, x); c.rest -= r; x += r; } }
  x = Math.round(x); c.xp += x; if (c.ses) c.ses.xp += x;
  while (c.lvl < 60 && c.xp >= G.XP[c.lvl]) {
    c.xp -= G.XP[c.lvl]; c.lvl++; c._d = 1; c.hp = c.mp = null;
    G.log(c, `You have reached level ${c.lvl}!`, 'ding'); c.ding = c.t;
    if (c.set.autotal !== 0) G.autoTalents(c);
    const learned = Object.values(G.ABIL[c.cls]).filter(a => a.r.split(',').some(r => +r.split(':')[0] === c.lvl) && G.knows(c, a)); // training
    if (learned.length) { const cost = Math.round(learned.length * (c.lvl ** 2.35) * .45); c.gold = Math.max(0, c.gold - cost); G.log(c, `Trained ${learned.map(a => a.n).join(', ')}`, 'learn'); }
    for (const id in c.bag) { const u = G.upgrade(c, id); if (u && u.can && u.pct > 1 && c.set.auto !== 0) G.equip(c, id, u.p); }
    G.legacy && G.legacy(c);
  }
  if (c.lvl >= 60) c.xp = 0;
  return x;
};
G.addRest = (c, sec) => { if (c.lvl >= 60) return; const m = 1 + (c.perks['n_5401'] || 0) * .04, need = G.XP[c.lvl]; c.rest = Math.min(Math.max(c.rest, need * 1.5 * m), c.rest + need * .05 * m * sec / 28800); };

// ---------- professions ----------
G.skillUp = (c, p, req) => {
  const s = c.prof[p]; if (!s || s.s >= s.cap) return;
  const d = s.s - req, g = G.PROFS[p] === 'gather' || p === 'Fishing' ? [25, 50, 100] : [15, 35, 60];
  let ch = d < g[0] ? 100 : d < g[1] ? 70 : d < g[2] ? 25 : 0; if (!ch) return;
  ch += (c.perks['n_5394'] || 0) * 4;
  if (p === 'Fishing') ch *= .7;
  if (R() * 100 < ch) { s.s++; if (s.s % 25 === 0 || s.s === s.cap) G.log(c, `Your skill in ${p} has increased to ${s.s}.`, 'skill'); G.legacy && s.s % 75 === 0 && G.legacy(c); }
};
G.skillColor = (s, req, p) => { const g = G.PROFS[p] === 'gather' || p === 'Fishing' ? [25, 50, 100] : [15, 35, 60], d = s - req; return d < 0 ? 'red' : d < g[0] ? 'orange' : d < g[1] ? 'yellow' : d < g[2] ? 'green' : 'gray'; };
G.nextTier = (c, p) => { const s = c.prof[p]; if (!s) return null; const i = G.TIERS.findIndex(t => t[1] > s.cap); if (i < 0) return null; const t = G.TIERS[i], lv = t[2 + (G.PROFS[p] === 'gather' ? 0 : 1)]; return {n:t[0], cap:t[1], lvl:lv, skill:t[4], cost:Math.round(t[5] * (1 - (c.perks.n_5397 || 0) * .05)), ok:c.lvl >= lv && s.s >= t[4] && c.gold >= t[5]}; };
G.trainTier = (c, p) => { const t = G.nextTier(c, p); if (!t || !t.ok) return false; c.gold -= t.cost; c.prof[p].cap = t.cap; G.log(c, `${p}: ${t.n}`, 'skill'); return true; };
G.learnProf = (c, p) => { if (c.prof[p] || G.PROFS[p] === 'second') return false; if (Object.keys(c.prof).filter(x => G.PROFS[x] !== 'second').length >= 2) return false; if (G.PROFS[p] === 'craft' && c.lvl < 5) return false; c.prof[p] = {s:1, cap:75}; if(Object.hasOwn(G.tools,p))c.kit[G.tools[p]]=1; return true; };
const nodeYield = (c, n) => {
  if(!c.prof[n.p]||c.prof[n.p].s<n.s||G.toolNeeded(c,n.p))return [];
  const got = [], hv = 1 + (c.perks['n_5395'] || 0) * .2;
  for (const y of n.y) { const scarce = y.c <= 10; if (R() * 100 < y.c * (scarce ? hv : 1)) got.push([y.n, ri(y.a, y.b) * (n.p === 'Herbalism' && G.RACES[c.race].cultivate && R() < .15 ? 2 : 1)]); }
  if (n.p === 'Fishing' && got.length && R() < (c.perks.n_5399 || 0) * .25) got[0][1]++;
  for (const [i, q] of got) { G.give(c, i, q); if (c.ses) c.ses.loot[i] = (c.ses.loot[i] || 0) + q; }
  G.skillUp(c, n.p, n.s); return got;
};
G.bestNode = (c, p) => { const s = c.prof[p]; return s && G.NODES.filter(n => n.p === p && n.s <= s.s && n.lv <= c.lvl + 8).pop(); };
G.canCraft = (c, r) => { const s = c.prof[r.p]; if (!s || s.s < r.sk || (r.favor && !c.done['rec:' + r.n])) return 0; let n = 1e9; for (const x of r.re) { const have = G.count(c, x.n), m = G.MATS[x.n]; const buy = m && m.buy ? Math.floor(c.gold / (m.buy * x.c)) : 0; n = Math.min(n, Math.floor(have / x.c) + buy); } return Math.min(n, 9999); };
const doCraft = (c, r) => {
  if (!G.canCraft(c, r)) return false;
  for (const x of r.re) { const have = Math.min(G.count(c, x.n), x.c); if (have) G.take(c, x.n, have); if (have < x.c) c.gold -= Math.round(G.MATS[x.n].buy * (x.c - have) * (1 - (c.perks.n_5397 || 0) * .05)); }
  let q = r.q; if (r.p === 'Cooking' && r.kind === 'food' && R() < (c.perks['n_5396'] || 0) * .1) q++;
  if (r.gear) G.loot(c, r.n, 'You create:'); else { G.give(c, r.n, q, 1); if (c.ses) c.ses.loot[r.n] = (c.ses.loot[r.n] || 0) + q; }
  G.skillUp(c, r.p, r.sk); return true;
};
G.craftTime = (c, r) => (r.gear ? 12 : r.p === 'Mining' ? 2.5 : (G.HINTS[r.n] || '').startsWith('Bolt') ? 3 : 4) / (1 + ((c.camp && c.camp.until > c.t && c.camp.obj.includes('bot')) ? .1 : 0));

// ---------- consumables ----------
G.use = (c, id) => {
  const it = G.item(id), o = it && it.cons; if (!o || !c.bag[id]) return 'Not in your bags';
  if (o.kind === 'bag') { const i = c.bags.length < 4 ? c.bags.length : c.bags.map((n, i) => [G.CONS[n].slots, i]).sort((a, b) => a[0] - b[0])[0][1]; if (c.bags[i] && G.CONS[c.bags[i]].slots >= o.slots) return 'Your bags are already as big'; G.take(c, id, 1); if (c.bags[i]) G.give(c, c.bags[i], 1, 1); c.bags[i] = id; return ''; }
  if (/food|elixir|flask/.test(o.kind)) { G.take(c, id, 1); const m = o.kind === 'food' ? 1 + (c.perks.n_5408 || 0) / 3 : c.camp && c.camp.until > c.t && c.camp.obj.includes('elixir') ? 1.5 : 1; c.buff[o.kind] = {n:id, until:c.t + o.min * 60 * m}; c._d = 1; return ''; }
  if (o.kind === 'potion' || o.kind === 'bandage') { const s = c._s || G.sheet(c); G.take(c, id, 1); if (o.t === 'mp') c.mp = Math.min(s.mana, (c.mp || 0) + o.amt); else c.hp = Math.min(s.hp, (c.hp || s.hp) + o.amt); return ''; }
  if (o.kind === 'camp' || o.kind === 'fire') return 'Set this up from Camp';
  return 'Pick a slot on your character sheet';
};
G.enchant = (c, id, p) => { const o = G.CONS[id], it = c.eq[p] && G.item(c.eq[p]); if (!o || !it || !c.bag[id]) return false; const ok = o.slot === 'wp' ? p === 'mh' && it.mel : o.slot === 'rg' ? p === 'rg' && it.wt !== 'wand' : o.slot === 'sd' ? it.slot === 'sd' : o.slot === p; if (!ok) return false; G.take(c, id, 1); c.ench[p] = id; c._d = 1; return true; };
// Camp: a fire kit plus your own feature; other players' fires add theirs (one feature per player)
G.makeCamp = (c, id, extra = []) => {
  const o = G.CONS[id]; if (c.campcd > c.t) return 'Your camp is on cooldown';
  const fire = ['n_4104','n_4103','n_4102'].find(k => c.bag[k]); if (!fire) return 'Cook a Campfire Kit first';
  if (o && (o.kind !== 'camp' || !c.bag[id])) return 'You need that feature in your bags';
  if (o && c.prof[o.p] == null) return `Placing this needs ${o.p}`;
  G.take(c, fire, 1); if (o && !(o.tier === 1 && c.perks['n_5414'])) G.take(c, id, 1);
  const obj = [...new Set([...(o ? [o.buff] : []), ...extra])].slice(0, G.CONS[fire].slots);
  c.camp = {obj, until:c.t + 3600 * (1 + (c.perks.n_5412 || 0) * .5)}; c.campcd = c.t + 3600 * (1 - [0, .08, .17, .25][c.perks['n_5405'] || 0]);
  if (obj.includes('rest') && c.lvl < 60) c.rest = Math.max(c.rest, G.XP[c.lvl] * .05);
  c._d = 1; G.log(c, 'You rest by the campfire.', 'camp'); return '';
};

// ---------- solo combat ----------
const MOBSPD = 2;
const newMob = (n, type, lvl, x = {}) => { const hp = Math.round(lerpT(MHP, lvl) * rnd(.93, 1.07) * (x.hp || 1)); return {n, type, lvl, hp, max:hp, dps:lerpT(MDPS, lvl) * (x.dps || 1), armor:lvl * 45 * (type === 'Beast' || type === 'Elemental' ? 1 : .85), ...x.o}; };
G.newMob = newMob;
const rageC = L => .0091107836 * L * L + 3.225598133 * L + 4.2652911;
// adds: more creatures in the same fight. The first target is m; the others swing too, and are fought one after the other.
// Public combat feedback. Keep the same small readout for solo and server
// snapshots without exposing the internal fight, its rolls or future actions.
G.combatStatus = F => {
  if (!F?.s || !F.m) return "";
  const s = F.s, m = F.m;
  switch(s.cls) {
    case 'warrior': return F.stance;
    case 'paladin': return F.bufs.find(b=>b.n==='n_4874'||b.n==='n_4875')?.n || '';
    case 'hunter': case 'warlock': return s.petKind || (s.offered ? 'offering' : '');
    case 'rogue': return F.cp + '/5';
    case 'druid': return s.form==='cat' ? 'Cat '+F.cp+'/5' : s.shape || '';
    case 'shaman': {
      if (F.mael) return F.mael+'/5';
      const totems=F.bufs.filter(b=>G.ABIL.shaman[b.n]?.totem && b.end>F.t).length;
      return totems ? totems+' totem'+(totems>1?'s':'') : '';
    }
    case 'mage': return F.ab ? F.ab+'/4' : m.singeUntil>F.t ? m.singe+'/5' : F.absorb>0 ? 'Ward' : '';
    case 'priest': return F.adds.some(a=>a.controlledUntil>F.t) ? 'Control' : m.weaveUntil>F.t ? m.weave+'/5' : F.absorb>0 ? 'Ward' : '';
    default: return '';
  }
};
// Solo road combat only. Keep rating dummies, parties and instances on base values.
// In spec order, compensate for utility that does little on short, repeated pulls.
const roadDamage = {
  warrior:[1,1.12,1], paladin:[1.24,1,1], hunter:[.95,1.08,.76],
  rogue:[1,1,1.08], priest:[1.28,1.28,1.12], shaman:[1,1,1.1],
  mage:[1.24,1,1.05], warlock:[1,1.18,1], druid:[1,.87,1,1.38]
};
G.startFight = (s, m, c, adds = []) => {
  const F = {s, m, adds:[], dead:[], t:0, cd:c.cds || (c.cds = {}), bx:{}, bufs:[], dots:[], gcd:0, cast:null, cp:Math.min(5, s.b.pullcp || 0), pr:{}, ms:(s.ranged || s.caster ? 4 : .8) + (s.b.approach || 0), mh:s.ranged ? .3 : .3, oh:s.oh ? .9 : 1e9, pet:1.5, dealt:0, healed:0, taken:0, ev:[], last5:-9, opened:0, flur:0, mael:0, ab:0, dm:0};
  if (c.trip && !c.trip.party && !m.group && !m.dummy && s.lvl >= 12) {
    F.solo = roadDamage[s.cls]?.[c.spec] || 1;
    F.cost = s.cls === 'paladin' && c.spec === 1 ? .58 : s.S.role === 'heal' ? .76 : s.cls === 'mage' && !c.spec ? .88 : 1;
    if (s.cls === 'hunter' && s.ranged && s.petKind) F.ms += c.spec === 1 ? 4 : 1;
  }
  F.hp = c.hp == null ? s.hp : Math.min(c.hp, s.hp);
  F.r = s.res === 'mana' ? (c.mp == null ? s.mana : Math.min(c.mp, s.mana)) : s.res === 'energy' ? 100 + (s.b.maxenergy || 0) : Math.min(60, (s.b.pullrage || 0) + (s.cls === 'warrior' ? 12 : 10));
  if (s.cls === 'warlock') F.pet = G.talRank(s.c, 'n_5329') ? .1 : 1.5 - .4 * G.talRank(s.c, 'n_5327');
  if (s.cls === 'warrior') { F.stance = s.S.role === 'tank' ? 'defensive' : 'battle'; F.sweeps = s.b.sweeps || 0; }
  if (s.cls === 'rogue' && s.b.coating) F.poison = s.c.plan?.poison || 'quick';
  F.mana2 = s.form ? (c.mp == null ? s.mana : c.mp) : 0;
  F.absorb = 0; F.tk = 1; F.tab = TAB(m.lvl - s.lvl);
  for (const x of adds) G.joinFight(F, x);
  return F;
};
// How long each class keeps a second creature busy with what it knows: a sheep, a trap, a fear, a stun.
const STOPS = {rogue:.75, warrior:.7, mage:.7, shaman:.7, paladin:.6, druid:.55, priest:.5, warlock:.6, hunter:.5}; // how often each class's plan stops a cast
const HOLD = G.HOLD = {mage:9, priest:7, warlock:9, druid:6, hunter:9, rogue:5, shaman:3, paladin:4, warrior:2};
// And how well it stands several at once, beyond what this quick maths can show: dodges and freezes on one side, no trick at all on the other.
const MANY = {paladin:2.05, hunter:1.8, shaman:1.9, warlock:1.6, druid:1.08, warrior:1.25, priest:1.07, mage:.93, rogue:.76};
G.joinFight = (F, m, delay = 0) => { m.ms = F.t + .8 + delay + (F.adds.length > (F.s.b.rootAdds || 0) ? 0 : HOLD[F.s.cls] * Math.min(1, .4 + F.s.lvl / 50) + (F.s.b.hold || 0)); F.adds.push(m); note(F, 'j', F.adds.length); };
const nextFoe = F => { // the one in front is dead
  if (F.s.cls === 'warrior') F.pr.kill = F.t + 15;
  F.dead.push(F.m); if (!F.adds.length) { F.over = 'win'; return; }
  F.m = F.adds.shift(); F.ms = Math.max(F.t + .3, Math.min(F.m.ms, F.t + MOBSPD)); F.tab = TAB(F.m.lvl - F.s.lvl); F.dots = F.dots.filter(d => d.area); F.cp = F.ab = 0; F.frozen = 0; F.m0 = F.t;
};
const splash = (F, v, count) => { if (v > 0) for (const m of F.adds.slice(0, count)) { m.hp -= v; F.dealt += v; if (m.hp <= 0) { F.adds.splice(F.adds.indexOf(m), 1); F.dead.push(m); if (F.s.cls === 'warrior') F.pr.kill = F.t + 15; } } };
const V = (F, k) => (F.s.b[k] || 0) + (F.bx[k] || 0);
const note = (F, who, v, x) => { if (F.live) F.ev.push([who, Math.round(v), x || '']); };
function dealt(F, dmg, a, sch, crit) {
  const m = F.m; let v = dmg * (1 + V(F, 'dmg') / 100) * (1 + V(F, 'vs.' + m.type) / 100);
  if (sch === 'Physical' || sch === 'Bleed') v *= 1 + V(F, 'phys') / 100; else v *= 1 + V(F, 'd.' + sch) / 100;
  if (F.solo) v *= F.solo;
  if (V(F, 'exec') && m.hp < m.max * .35) v *= 1 + V(F, 'exec') / 100;
  if (sch === 'Fire' && m.singeUntil > F.t) v *= 1 + V(F, 'scorch') * m.singe / 500;
  if (sch === 'Shadow' && m.weaveUntil > F.t) v *= 1 + V(F, 'weave') * m.weave / 500;
  if (a && a.n === 'n_5275') v = dmg; // already based on the final critical hit
  if (V(F, 'aoe') && F.adds.length) v *= 1 + V(F, 'aoe') / 100;
  if (m.trait==='guard' && F.t - (F.m0 || 0) < 3) v *= .55;
  if (F.stance === 'defensive') v *= .92;
  if (crit && F.s.b.retEdge) {
    const stack = F.bufs.find(x => x.n === 'n_5079');
    buff(F, 'n_5079', 20, {dmg:Math.min(5 * F.s.b.retEdge, (stack?.fx.dmg || 0) + F.s.b.retEdge)});
  }
  if (m.markUntil > F.t && a?.n !== 'n_4915') m.stored += v * .35;
  if (m.dummy !== 1) m.hp -= v; F.dealt += v;
  const ls = V(F, 'ls') + (sch === 'Shadow' ? V(F, 'shadowLeech') : 0) + (a && a.leech || 0); if (ls) heal(F, v * ls / 100, 1);
  note(F, a?.petAttack ? 'pet' : 'm', v, crit ? 'crit' : '');
  if (m.challenge && m.hp > 0 && m.hp <= m.max * .7 && m.strikeAt == null) { m.strikeAt = F.t + 3; note(F, 'w', 3, 'cast'); }
  return v;
}
function heal(F, v, quiet) { const h = Math.min(v, F.s.hp - F.hp); F.hp += h; F.healed += v; if (!quiet && h > 0) note(F, 'h', h); }
const phys = (F, v, ap) => v * (1 - armorDR(Math.max(0, F.m.armor * (1 - V(F, 'arpen') / 100)), F.s.lvl));
const apNow = F => F.s.ap + (F.bx.ap || 0) + (F.bx.rap || 0) + F.s.ap * (F.bx.pap || 0) / 100;
const spNow = F => (F.s.sp + (F.bx.sp || 0)) * (1 + (F.bx.psp || 0) / 100);
function swing(F, w, off, special, mult = 1, flat = 0, a) { // returns damage or -1
  const s = F.s, T = F.tab, dw = s.oh && !special && !s.ranged ? 19 : 0, r = R() * 100;
  const miss = Math.max(0, T[0] + dw - s.hit - (off ? V(F, 'ohhit') : 0)); let x = miss; if (r < x) { note(F, 'm', 0, 'miss'); return -1; }
  if (!s.ranged || (a && a.melee)) {
    x += Math.max(0, T[2] - V(F, 'expert')) * (a && a.nododge ? 0 : 1); if (r < x) { F.pr.dodge = F.t + 5; if (R() * 100 < V(F, 'cpdodge')) F.cp = Math.min(5, F.cp + 1); note(F, 'm', 0, 'dodge'); return -1; }
    if (!(a && a.behind)) { x += Math.max(0, T[3] - V(F, 'expert')) * (s.S.role === 'tank' || !F.m.group ? 1 : 0); if (r < x) { note(F, 'm', 0, 'parry'); return -1; } }
  }
  const ap = apNow(F), sp = special ? (w.spd > 3 ? 3.3 : w.spd < 1.9 ? 1.7 : w.spd > 2.65 && s.ranged ? 2.8 : 2.4) : w.spd;
  let d = (rnd(w.min, w.max) + ap / 14 * sp + (F.bx.flat || 0)) * mult + flat, crit = 0;
  if (a?.n === 'n_4905' && F.m.poisonUntil > F.t) d *= 1.5;
  if (off) d *= .5 * (1 + V(F, 'oh') / 100);
  const cr = V(F, 'crit') - (s.b.crit || 0) + s.crit + (a ? V(F, 'abc.' + a.n) : 0) - Math.max(0, F.m.lvl - s.lvl) * .6;
  if (!special && !s.ranged && R() * 100 < T[4]) d *= T[5];
  else if (special && takeColdBlood(F) || R() * 100 < cr) { crit = 1; d *= 2 + (V(F, 'cdm') / 100); }
  d = a && a.sch && a.sch !== 'Physical' ? d : phys(F, d);
  if (a) d *= 1 + V(F, 'ab.' + a.n) / 100;
  d = dealt(F, d, a, a && a.sch || 'Physical', crit); onHit(F, w, crit, special, d, off, a); return d;
}
function takeColdBlood(F) {
  if (!F.bx.coldblood) return false;
  F.bufs = F.bufs.filter(b => b.n !== 'n_4913'); recalc(F); return true;
}
function idlePoison(F, shiv) {
  const b = F.s.b, m = F.m;
  if (shiv && b.venom) buff(F, 'n_5139', 6, {poison:b.venom});
  if (!shiv && R() * 100 >= 20 + (b.poisonChance || 0)) return;
  const hit = b.coating * (1 + V(F, 'poison') / 100);
  m.poisonUntil = F.t + 8;
  if (F.poison === 'deadly') {
    let dot = F.dots.find(x => x.n === 'deadlypoison');
    if (!dot) F.dots.push(dot = {n:'deadlypoison', tick:1, next:F.t + 1, sch:'Nature', stacks:0});
    dot.stacks = Math.min(5, dot.stacks + 1); dot.end = F.t + 8; dot.d = hit * .18 * dot.stacks;
  } else if (F.poison === 'hobbling') m.slowUntil = m.poisonUntil;
  else {
    if (F.poison === 'wound') m.woundUntil = m.poisonUntil;
    dealt(F, hit * (F.poison === 'wound' ? .4 : 1), null, 'Nature');
  }
}
function onHit(F, w, crit, special, d, off, a) {
  const s = F.s, b = s.b;
  if (s.res === 'rage') { if (!special) F.r = Math.min(100, F.r + d / rageC(s.lvl) * 7.5 * (crit ? 1.5 : 1) * (off ? .75 : 1) * 1.15 + (b.ragehit || 0)); }
  if (V(F, 'onhit.Holy')) dealt(F, (V(F, 'onhit.Holy') * w.spd * .55 + spNow(F) * .05 * w.spd) * (1 + (b.seal || 0) / 100), null, 'Holy');
  if (V(F, 'onhit.Fire')) dealt(F, V(F, 'onhit.Fire'), null, 'Fire');
  if (V(F, 'proc7') && R() < 7 * w.spd / 60) dealt(F, (rnd(w.min, w.max) + apNow(F) / 14 * w.spd) * .7 * (1 + (b.seal || 0) / 100), null, 'Holy');
  if (F.poison) idlePoison(F, a?.n === 'n_4902');
  if (a?.n === 'n_6402') F.ms += 3;
  if (a?.n === 'n_4903') F.m.openVein = F.t + 15;
  if (a?.n === 'n_4869') F.m.woundUntil = F.t + 10;
  if (F.adds.length && (F.bx.cleave || F.sweeps > 0)) { splash(F, d, 1); if (F.sweeps) F.sweeps--; }
  if (F.wild > 0 && F.wildUntil > F.t) { F.wild--; F.r = Math.min(100, F.r + 5); }
  if (F.drink > 0) { F.drink--; heal(F, s.hp * b.drink / 100); }
  if (b.unbound && (F.bx.proc7 || F.bx['onhit.Holy'])) F.seals = Math.min(b.unbound, (F.seals || 0) + 1);
  if (b.windfury && !F.wf && F.t > (F.wfcd || 0) && R() < .2) { F.wf = 1; F.wfcd = F.t + 3; for (let i = 0; i < 2; i++) swing(F, w, 0, 0, 1 + (b.wf || 0) / 100 * .4, b.windfury / 14 * w.spd); F.wf = 0; }
  if (b.maelstrom && R() < w.spd * .13 * b.maelstrom / 100) F.mael = Math.min(5, F.mael + 1);
  if (crit) {
    if (b.flurry && !s.ranged) F.flur = 3;
    if (b.deep) F.dots.push({n:'n_5000', tick:3, next:F.t + 3, end:F.t + 12, d:(w.min + w.max) / 2 * b.deep / 100 / 4, sch:'Bleed'}), F.dots = F.dots.filter((x, i, a) => x.n !== 'n_5000' || i === a.findLastIndex(y => y.n === 'n_5000'));
    if (b.sealfate && special) { if (s.res === 'energy' && R() * 100 < b.sealfate) F.cp = Math.min(5, F.cp + 1); else if (s.res === 'rage') F.r = Math.min(100, F.r + 5); }
  }
  if (b.opproc && F.dots.some(x => x.n === 'n_4856') && R() * 100 < b.opproc) F.pr.dodge = F.t + 5;
}
function spell(F, a, dmg) {
  const s = F.s, T = F.tab, ph = a.sch === 'Physical';
  if (R() * 100 < Math.max(ph ? 0 : 1, (ph ? T[0] + T[2] : T[1]) - (ph ? s.hit : s.shit))) { note(F, 'm', 0, ph ? 'miss' : 'resist'); return 0; }
  if (ph) dmg = phys(F, dmg);
  let v = dmg * (1 + V(F, 'ab.' + a.n) / 100), cr = (ph ? s.crit + (F.bx.crit || 0) : s.scrit + (F.bx.scrit || 0)) + V(F, 'abc.' + a.n), crit = 0, frozen = 0;
  if (a.chill && s.b.freeze && R() * 100 < s.b.freeze) { frozen = 1; }
  if (frozen) { F.frozen = F.t + 5; F.cd.n_4952 = 0; }
  if (a.sch === 'Frost' && F.frozen > F.t) { frozen = 1; if (a.n === 'n_4952') F.frozen = 0; }
  if (a.n === 'n_4951' || a.n === 'n_4949') v *= 1 + .12 * F.ab;
  if (a.n === 'n_4951') v += s.mana * .035;
  if (frozen) { cr += V(F, 'shatter'); if (a.n === 'n_4952') v *= 4; }
  if (ph && takeColdBlood(F) || R() * 100 < cr) { crit = 1; v *= ph ? 2 + V(F, 'cdm') / 100 : 1.5 + V(F, 'scdm') / 200 + (a.sch === 'Shadow' ? V(F, 'cdm') / 200 : 0); }
  v = dealt(F, v, a, a.sch, crit);
  if (a.n === 'n_4954' && s.b.scorch) stackDebuff(F, 'singe');
  if (a.sch === 'Shadow' && s.b.weave) stackDebuff(F, 'weave');
  if (crit && a.sch === 'Fire' && s.b.ignite) F.dots.push({n:'n_5275', tick:2, next:F.t + 2, end:F.t + 4, d:v * s.b.ignite / 200, sch:'Fire', raw:1});
  if (crit && s.b.sealfate && a.cp) F.cp = Math.min(5, F.cp + 1);
  return v;
}
function stackDebuff(F, key) {
  const m = F.m, until = key + 'Until';
  m[key] = m[until] > F.t ? Math.min(5, m[key] + 1) : 1;
  m[until] = F.t + 15;
}
const charmableAdd = F => F.adds.find(m => m.type === 'Humanoid' && !m.elite && !m.leader && m.hp > 0);
const costOf = (F, a) => {
  const s = F.s, m = 1 - Math.min(90, V(F, 'cost') + V(F, 'cost.' + a.n) + (a.totem ? V(F, 'totemCost') : 0) + (a.k === 'h' ? V(F, 'healcost') : 0)) / 100;
  if (a.m) return rank(a, s.lvl)[1] * m * (F.cost || 1);
  const e = a.e || 0; return e <= 0 ? e : Math.max(a.k === 'b' ? 0 : 5, e * m - V(F, 'rcost.' + a.n) - (V(F, 'rcostall') || 0));
};
function ready(F, a) {
  const s = F.s, c = s.c;
  if ((a.n === 'n_6387' || a.n === 'n_5060') && F.cd.forbear > F.now0 + F.t) return false;
  if (a.n === 'n_4873' && F.bufs.some(x => x.n === 'n_5028')) return false;
  if ((F.cd[a.n] || 0) > F.now0 + F.t) return false;
  if (a.form && a.form !== s.form) return false; if (!a.form && s.form && a.k !== 'b' && a.k !== 'h') return false;
  if (a.n === 'n_4894' && !s.petKind) return false;
  if ((a.n === 'n_4980' || a.n === 'n_4942') && F.bufs.some(b => b.n === a.n)) return false;
  if (a.melee && s.ranged && F.t > 1) return false; if (a.rng && !s.rg) return false;
  if (a.charm && !charmableAdd(F)) return false;
  if (a.totem === 'earth' && !F.adds.length) return false;
  if (a.totem === 'fire' && !F.adds.length && !F.m.elite && !F.m.dummy && F.m.hp <= F.m.max * .7) return false;
  if (a.n === 'n_5190' && !F.adds.length && F.hp > s.hp * .75) return false;
  if (a.n === 'n_4952' && !(F.frozen > F.t) && F.m.hp > F.m.max * .15) return false;
  if (a.n === 'n_4950' && F.ab >= 4 && s.known.some(b => b.n === 'n_4949' && costOf(F, b) <= F.r)) return false;
  if (a.need && F.mael < 5) return false;
  if (a.ex && F.m.hp > F.m.max * (a.n === 'n_4921' ? .35 : .2)) return false;
  if (a.open && F.t > .5 && a.n !== 'n_4953') return false; if (a.n === 'n_4953' && F.t > .5 && !(V(F, 'ct.n_4953') && (F.cd.n_4953 || 0) <= F.now0 + F.t)) return false;
  if (a.vs && !a.vs.includes(F.m.type)) return false;
  if (a.pr && !(F.pr[a.pr] > F.t)) return false;
  if (a.low && F.hp > s.hp * a.low / 100) return false;
  if (a.lowm && F.r > s.mana * a.lowm / 100) return false; if (a.tap && F.hp < s.hp * .5) return false;
  if (a.min && F.r < a.min) return false;
  if (a.fin) { const short = F.m.hp < F.m.max * .25 && !F.m.dummy; if (a.mincp ? F.cp < Math.min(a.mincp, 5) : F.cp < (short ? 2 : 5)) return false; }
  if (a.k === 'h' && (F.hp > s.hp * (a.cd ? .7 : .5) || F.m.dummy)) return false;
  if (a.k === 'b' && a.dur > 1.5 && F.bufs.some(b => b.n === a.n && b.end > F.t + 1)) return false;
  if (a.k === 'b' && a.cd >= 120 && !a.low && !F.m.dummy && F.m.hp < F.m.max * .5) return false; if (a.k === 'b' && a.cd >= 600 && !a.low && !F.m.elite && !a.lowm && !F.m.dummy) return false;
  if (a.k === 'd' && !a.aoe && (F.dots.some(d => d.n === a.n && d.end > F.t + 1) || (F.m.hp < F.m.max * .2 && !F.m.dummy))) return false;
  const cost = costOf(F, a);
  if (s.form && a.m) return F.mana2 >= cost + (a.k === 'h' ? s.mana * .1 : 0);
  return cost <= 0 || F.r >= cost;
}
function fire(F, a) { // the ability lands
  const s = F.s, L = s.lvl, [v] = rank(a, L), cost = costOf(F, a);
  if (F.stance) {
    const stance = {n_6472:'battle', n_4857:'battle', n_4866:'berserker', n_4868:'berserker', n_4859:'defensive', n_4860:'defensive', n_4873:'defensive'}[a.n];
    if (stance && stance !== F.stance) { F.stance = stance; F.r = Math.min(F.r, 25 + (s.b.keepRage || 0)); }
    if (a.n === 'n_6472') F.ms += 1;
    if (a.n === 'n_4865') { F.wild = 4; F.wildUntil = F.t + 8; }
    if (a.n === 'n_5028') F.stand = s.hp * .3;
  }
  if (a.n === 'n_6387' || a.n === 'n_5060') F.cd.forbear = F.now0 + F.t + 60;
  if (a.n === 'n_5060') F.absorb = s.hp;
  if (s.form && a.m) {
    // A feral heal includes the Mana and recovery time to take animal form again.
    F.mana2 -= cost + (a.k === 'h' ? s.mana * .1 : 0);
    F.last5 = F.t;
    if (a.k === 'h') F.gcd = F.t + 1.5;
  } else if (cost > 0) { F.r -= cost; if (s.res === 'mana') F.last5 = F.t; } else if (cost < 0) F.r = Math.min(100, F.r - cost);
  let cd = Math.max(0, ((a.cd || 0) - V(F, 'cd.' + a.n)) * (1 - V(F, 'cdp.' + a.n) / 100)); if (a.n === 'n_4953') cd = V(F, 'ct.n_4953') ? 18 : 0; if (cd) F.cd[a.n] = F.now0 + F.t + cd;
  if (a.pr) F.pr[a.pr] = 0; if (a.need) F.mael = 0;
  let cpm = 1; if (a.fin) { cpm = F.cp / 5; const k = F.cp; F.cp = 0; if (R() * 100 < V(F, 'cpfin')) F.cp = 1; if (V(F, 'relent') && R() * 100 < V(F, 'relent') * k) F.r = Math.min(100 + (s.b.maxenergy || 0), F.r + 25); }
  const spw = spNow(F), apw = apNow(F), co = (a.co || 0) * Math.min(1, .4 + L / 50);
  const direct = v * rnd(.94, 1.06) * cpm + co * spw + (a.apc || 0) * apw * cpm + (a.rapc || 0) * apw * (a.k === 's' ? 1 : 1);
  if (a.charm) {
    const m = charmableAdd(F);
    if (m) { m.controlledUntil = F.t + a.dur; m.ms = F.t + .5; }
  } else if (a.n === 'n_4923' && F.hp < s.hp * .55 && !F.m.dummy) {
    idleCasterHeal(F, (v + co * s.healp) * s.healm * 1.2);
  } else if (a.k === 'w') { const w = a.rng ? s.rg : s.mh, d = swing(F, w, 0, 1, a.wm, v, a); if (d >= 0) { if (a.cp) F.cp = Math.min(5, F.cp + a.cp + (a.open && V(F, 'opencp') > R() || a.n === 'n_4902' && V(F, 'shankcp') > R() ? 1 : 0)); if (a.aoe) splash(F, d * .7); } }
  else if (a.n === 'n_4881' && F.hp < s.hp * .75 && !F.m.dummy) idleHolyHeal(F, (v + co * s.healp) * s.healm, cost, true);
  else if (a.k === 's') { const d = spell(F, a, a.ex && s.res === 'rage' ? direct + (F.r * v / 45) : direct); if (a.aoe) splash(F, d * .7); if (a.ex && s.res === 'rage') F.r = 0; if (d && a.healp) heal(F, s.hp * a.healp / 100);
    if (d && a.n === 'n_4870' && s.b.drink) F.drink = 3;
    if (d && a.n === 'n_4915') { F.m.markUntil = F.t + 4; F.m.stored = 0; }
    if (d && (a.n === 'n_4876' || a.n === 'n_4882')) {
      const seal = F.bufs.find(x => x.excl === 'seal');
      if (seal) {
        dealt(F, d * ((seal.n === 'n_4875' ? .35 : .2) + .1 * (F.seals || 0)), null, 'Holy');
        if (a.n === 'n_4876') {
          F.seals = 0; F.bufs.splice(F.bufs.indexOf(seal), 1); recalc(F);
          F.r = Math.min(s.mana, F.r + rank(G.ABIL.paladin[seal.n], L)[1] * (s.b.sealRefund || 0) / 100);
        }
      }
    }
    if (d && a.n === 'n_4950') { F.ab = Math.min(4, F.ab + 1); F.arcaneUntil = F.t + 18; }
    if (d && (a.n === 'n_4951' || a.n === 'n_4949')) F.ab = 0;
    if (d && (a.n === 'n_4933' || a.n === 'n_4936') && s.b.overload && R() * 100 < s.b.overload) {
      const echo = spell(F, a, direct * .5); if (a.aoe) splash(F, echo * .7);
    } }
  else if (a.k === 'd') { const dur = (a.dur || 12), tick = a.n === 'n_4878' ? 1 : a.sch === 'Bleed' ? 2 : 3, n = Math.round(dur / tick), tot = (v * cpm + co * spw + (a.apc || 0) * apw * cpm + (a.rapc || 0) * apw) * (1 + V(F, 'ab.' + a.n) / 100) * (1 + V(F, 'dot') / 100) * (1 + (V(F, 'dotcdm') && a.sch === 'Shadow' ? s.scrit / 100 : 0)) ; F.dots = F.dots.filter(d => d.n !== a.n); F.dots.push({n:a.n, tick, next:F.t + tick, end:F.t + dur + .01 + (a.n === 'n_4909' ? s.b.extraBleed || 0 : 0), d:tot / n * (a.n === 'n_4909' && F.m.openVein > F.t ? 1.3 : 1), sch:a.sch, leech:a.leech, area:a.aoe}); if (a.cp) F.cp = Math.min(5, F.cp + a.cp + (a.open && V(F, 'opencp') > R() ? 1 : 0)); }
  else if (a.k === 'h') { let h = (v + (a.co || 0) * s.healp * Math.min(1, .4 + L / 50)) * s.healm * (1 + V(F, 'ab.' + a.n) / 100);
    if (s.cls === 'paladin') idleHolyHeal(F, h, cost);
    else if ((s.cls === 'priest' || s.cls === 'shaman') && a.ct) idleCasterHeal(F, h);
    else {
      h *= R() * 100 < s.scrit ? 1.5 : 1;
      const ticks = a.n === 'n_4978' || a.n === 'n_4980' ? 4 : a.n === 'n_4927' || a.n === 'n_4942' ? 5 : 0;
      if (ticks) {
        const immediate = a.n === 'n_4980' ? .6 : a.n === 'n_4942' ? .4 : 0;
        if (immediate) heal(F, h * immediate);
        buff(F, a.n, ticks * 3, {});
        Object.assign(F.bufs.at(-1), {next:F.t + 3, bloom:h * (1 - immediate) / ticks});
      } else heal(F, h);
    }
  }
  else if (a.k === 'b') { const fx = {...G.parseFx(a.fx)}; if (a.fxr === 'absorb') F.absorb = (v + spw * .3) * (1 + V(F, 'absorb') / 100); else if (a.fxr) fx[a.fxr] = (fx[a.fxr] || 0) + v; if (a.manap) F.r = Math.min(s.mana, F.r + s.mana * a.manap / 100); if (a.tap) { F.hp -= v; F.r = Math.min(s.mana, F.r + v * (1 + V(F, 'ab.n_4972') / 100)); }
    if (a.excl) F.bufs = F.bufs.filter(b => b.excl !== a.excl); if (a.dur > 1) buff(F, a.n, a.dur * (a.n === 'n_4907' ? .4 + .6 * cpm : 1) * (1 + V(F, 'dur.' + a.n) / 100), fx, a.excl); }
  if (a.mend || a.totem) {
    const b = F.bufs.find(b => b.n === a.n);
    if (a.totem === 'earth' && s.b.earthRoot) {
      F.ms += s.b.earthRoot;
      for (const m of F.adds) m.ms += s.b.earthRoot;
    }
    if (a.mend) { b.left = a.mend; b.restore = (v + .15 * s.healp) * s.healm; }
    if (a.totem === 'fire' || a.totem === 'water') { b.next = F.t + 3; b.pulse = v + co * spw; }
  }
  if (a.self) buff(F, a.n, a.sdur, G.parseFx(a.self));
  F.lastAb = a.n;
}
function idleCasterHeal(F, h) {
  const s = F.s, crit = R() * 100 < s.scrit;
  const before = F.hp;
  heal(F, crit ? h * 1.5 : h);
  if (!crit || F.hp <= before) return;
  if (s.b.aegis) {
    buff(F, 'n_5184', 10, {});
    F.bufs.at(-1).ward = (F.hp - before) * s.b.aegis / 100;
  }
  if (s.b.healArmor) buff(F, s.cls === 'priest' ? 'n_5192' : 'n_5250', 10, {armor:s.armor * s.b.healArmor / 100});
}
function idleHolyHeal(F, h, cost, jolt) {
  const s = F.s, crit = F.bufs.some(x => x.n === 'n_5045') || R() * 100 < s.scrit + (jolt ? 15 * G.talRank(s.c, 'n_5052') : 0);
  if (crit) {
    F.bufs = F.bufs.filter(x => x.n !== 'n_5045'); recalc(F);
    F.r = Math.min(s.mana, F.r + cost * (s.b.radiance || 0) / 100);
    if (jolt && s.b.infusion) buff(F, 'n_5049', 10, {'ct.n_4884':s.b.infusion});
  }
  heal(F, h * (crit ? 1.5 : 1));
}
function buff(F, n, dur, fx, excl) { F.bufs = F.bufs.filter(b => b.n !== n); F.bufs.push({n, end:F.t + dur, fx, excl}); recalc(F); }
function recalc(F) { F.bx = {}; for (const b of F.bufs) addFx(F.bx, b.fx); }
function hitMe(F, m) { // monster swing
  if (F.bx.immune) return note(F, 'p', 0, 'immune');
  const s = F.s, d = m.lvl - s.lvl; let r = R() * 100;
  if (s.petKind && !m.group && R() < petProfile[s.petKind][m === F.m ? 1 : 2] + (F.solo && s.ranged && s.c.spec === 1 ? .14 : 0)) return; // the pet has its attention
  if ((r -= 5 - d * .4) < 0) return note(F, 'p', 0, 'miss');
  if ((r -= s.dodge + (F.bx.dodge || 0) - d * .4) < 0) { note(F, 'p', 0, 'dodge'); F.pr.dodge = F.t + 5; if (s.block && s.b.rageavoid) F.r = Math.min(100, F.r + s.b.rageavoid); return; }
  if ((r -= s.parry) < 0) { F.pr.parry = F.t + 5; if (s.block && s.b.rageavoid) F.r = Math.min(100, F.r + s.b.rageavoid); return note(F, 'p', 0, 'parry'); }
  let v = m.dps * MOBSPD * rnd(.8, 1.2) * (1 - armorDR(s.armor + (F.bx.armor || 0), m.lvl)) * (1 - Math.min(90, s.dr + (F.bx.dr || 0)) / 100) * (F.adds.length || F.dead.length ? MANY[s.cls] : s.cls === 'rogue' ? .85 : 1);
  if (R() * 100 < clamp(5 + d * .6 - (s.b.def || 0) * .04, 0, 20)) v *= 2;
  if (s.block && R() * 100 < s.block + (F.bx.block || 0)) { v = Math.max(0, v - s.bv); F.pr.block = F.t + 5; if (V(F, 'thorn')) dealt(F, V(F, 'thorn') * .8, null, 'Holy'); if (s.res === 'rage') F.r = Math.min(100, F.r + (s.b.rageblock || 0)); if (s.b.manablock) F.r = Math.min(s.mana, F.r + s.mana * s.b.manablock / 100); }
  else if (s.cls === 'shaman' && V(F, 'thorn') && F.t > (F.lsc || 0)) { F.lsc = F.t + 3; dealt(F, V(F, 'thorn') * (1 + V(F, 'ab.n_4932') / 100), null, 'Nature'); }
  if (F.stance === 'defensive') v *= .92;
  if (F.stand > 0) { const used = Math.min(v, F.stand); F.stand -= used; v -= used; }
  if (s.b.aegis) {
    const b = F.bufs.find(b => b.ward);
    if (b) { const blocked = Math.min(v, b.ward); b.ward -= blocked; v -= blocked; if (!b.ward) b.end = F.t; }
  }
  if (F.absorb > 0) { const a = Math.min(F.absorb, v); F.absorb -= a; v -= a; }
  if (m.trait==='fury' && m.hp < m.max*.5) v *= 1.6;
  if (m.trait==='drain' && m.hp>0) m.hp = Math.min(m.max,m.hp+v*(m.woundUntil > F.t ? .2 : .4));
  F.hp -= v; F.taken += v; note(F, 'p', v); if (F.hp <= 0 && !F.killer) F.killer = m;
  if (s.cls === 'priest' && v > 0 && F.hp > 0) {
    const prayer = F.bufs.find(b => b.n === 'n_5201' && b.left);
    if (prayer) { heal(F, prayer.restore); if (!--prayer.left) prayer.end = F.t; }
  }
  if (F.cast && !F.cast.pushed && (!s.b.castkeep || R() * 100 > s.b.castkeep)) {
    F.cast.end += .3;
    if (F.solo) F.cast.pushed = true;
  }
  if (s.res === 'rage') F.r = Math.min(100, F.r + v / rageC(s.lvl) * 2.5);
}
// Advance the fight to its next event. Returns seconds used; F.over is set at the end.
G.stepFight = (F, max) => {
  const s = F.s, casting = F.cast, hasteM = 1 + (s.haste + (F.bx.haste || 0) + (F.flur > 0 ? s.b.flurry : 0)) / 100;
  if (F.now0 == null) F.now0 = s.c.t;
  let nt = Math.min(F.ms, F.tk, casting ? casting.end : F.gcd > F.t ? F.gcd : F.t + .1);
  const wand = s.caster && s.rg && s.eq.rg.wt === 'wand', meleeOn = !s.ranged && !(s.caster && (casting || F.ms > F.t + 1.9 && F.t < 4));
  if (s.ranged ? !casting || true : meleeOn && !wand) nt = Math.min(nt, Math.max(F.mh, F.t)); if (s.oh) nt = Math.min(nt, F.oh);
  for (const b of F.bufs) if (b.next) nt = Math.min(nt, b.next);
  for (const m of F.adds) nt = Math.min(nt, m.ms); if (s.petdps) nt = Math.min(nt, F.pet); for (const d of F.dots) nt = Math.min(nt, d.next);
  if (F.m.strikeAt != null && !F.m.struck) nt = Math.min(nt, F.m.strikeAt);
  nt = Math.max(nt, F.t); const dt = nt - F.t; if (dt > max) return -1; F.t = nt;
  if (F.m.strikeAt != null && F.m.strikeAt <= F.t && !F.m.struck) { // the plan stops the cast if it can, or braces for it. Fighting it yourself is surer
    F.m.struck = true; const stop = F.bufs.some(b => b.n === 'n_6387' && b.end > F.t) || s.petKind === 'spellhound' || R() < (STOPS[s.cls] || .4) * Math.min(1, .5 + s.lvl / 40), hit = stop ? 0 : Math.ceil(s.hp / 2 * (R() < .3 ? .5 : 1));
    F.hp -= hit; F.taken += hit; note(F, 'p', hit, hit ? 'crush' : 'stopped'); if (F.hp <= 0) { F.over = 'lose'; return dt; }
  }
  if (s.res === 'energy') F.r = Math.min(100 + (s.b.maxenergy || 0), F.r + dt * 10 * (1 + V(F, 'energy') / 100)); else if (s.res === 'rage') F.r = Math.min(100, F.r + dt * (s.b.rps || 0));
  if (F.m.markUntil && F.t >= F.m.markUntil) {
    F.m.markUntil = 0;
    if (!F.m.dummy) F.m.hp -= F.m.stored;
    F.dealt += F.m.stored; note(F, 'm', F.m.stored);
  }
  if (F.absorb && s.cls === 'paladin' && !F.bufs.some(x => x.n === 'n_5060' && x.end > F.t)) F.absorb = 0;
  if (F.stand && !F.bufs.some(x => x.n === 'n_5028' && x.end > F.t)) F.stand = 0;
  if (F.absorb && (s.cls === 'mage' || s.cls === 'priest') && !F.bufs.some(b => b.end > F.t && (b.n === 'n_4955' || b.n === 'n_4926'))) F.absorb = 0;
  if (F.ab && F.arcaneUntil <= F.t) F.ab = 0;
  for (const b of F.bufs) if (b.next <= F.t + 1e-6 && b.next <= b.end + 1e-6) {
    b.next += 3;
    if (b.bloom) heal(F, b.bloom, 1);
    if (b.n === 'n_6432') dealt(F, b.pulse, null, 'Fire');
    if (b.n === 'n_5255') F.r = Math.min(s.mana, F.r + s.mana * .06);
  }
  if (F.bufs.length && F.bufs.some(b => b.end <= F.t)) { F.bufs = F.bufs.filter(b => b.end > F.t); recalc(F); }
  if (F.t >= F.tk) { F.tk += 2; if (s.form) F.mana2 = Math.min(s.mana, F.mana2 + 2 * ((F.t - F.last5 > 5 ? s.regenOOC : 0) + s.regenC)); if (s.res === 'mana') F.r = Math.min(s.mana, F.r + 2 * ((F.t - F.last5 > 5 ? s.regenOOC : 0) + s.regenC)); if (s.b.hregen) heal(F, s.hp * s.b.hregen / 100 * 2, 1); if (G.RACES[s.c.race].regen) heal(F, s.spi * .15, 1); }
  for (const d of F.dots) if (F.t >= d.next - 1e-6) { d.next += d.tick; const v = dealt(F, d.d, d.raw ? d : null, d.sch); if (d.area) splash(F, v); if (d.leech) heal(F, v * d.leech / 100, 1); } F.dots = F.dots.filter(d => d.next <= d.end + .01);
  if (s.petdps && F.t >= F.pet) {
    F.pet += 2;
    const fire = s.petKind === 'imp', scale = fire ? 1 : 1 - armorDR(F.m.armor, s.lvl) * .8;
    dealt(F, s.petdps * 2 * rnd(.8, 1.2) * (1 + (F.bx.pet || 0) / 100) * (R() < .1 ? 2 : 1) * scale, {petAttack:1}, fire ? 'Fire' : 'Physical');
    if (s.petKind === 'succubus' && !(F.cd.beguile > F.now0 + F.t)) {
      const m = charmableAdd(F);
      if (m) { m.ms = Math.max(m.ms, F.t + 7); F.cd.beguile = F.now0 + F.t + 18; }
    }
  }
  if (s.ranged) { if (F.t >= F.mh && s.rg) { F.mh = F.t + s.rg.spd / hasteM; swing(F, s.rg); } else if (F.t >= F.mh) { F.mh = F.t + s.mh.spd; swing(F, s.mh); } }
  else if (meleeOn && !wand && F.t >= F.mh) { F.mh = F.t + s.mh.spd / hasteM; if (F.flur > 0) F.flur--; swing(F, s.mh); }
  if (s.oh && F.t >= F.oh) { F.oh = F.t + s.oh.spd / hasteM; if (F.flur > 0) F.flur--; swing(F, s.oh, 1); }
  if (F.t >= F.ms) { F.ms = F.t + MOBSPD * (F.m.slowUntil > F.t ? 1.25 : 1) * (s.b.freeze && s.lvl > 10 ? 1.15 : 1) * (1 + V(F, 'snare') / 100); if (!F.m.dummy) hitMe(F, F.m); }
  for (const m of F.adds) if (F.t >= m.ms) { m.ms = F.t + MOBSPD * (s.b.freeze && s.lvl > 10 ? 1.15 : 1) * (1 + V(F, 'snare') / 100); if (m.controlledUntil > F.t) dealt(F, phys(F, m.dps * MOBSPD), null, 'Physical');
    else hitMe(F, m); }
  if (casting && F.t >= casting.end) { F.cast = null; if (casting.wand) { F.lastAb = casting.a.n; const w = s.rg; let d = rnd(w.min, w.max) * (1 + V(F, 'wand') / 100); if (R() < .05) d *= 1.5; dealt(F, d, null, 'Arcane'); } else fire(F, casting.a); }
  if (!F.cast && F.gcd <= F.t && F.m.hp > 0) {
    if (F.hp < s.hp * .35 && !F.m.dummy) { const p = s.c.set.potion; if (p && s.c.bag[p] && G.CONS[p] && (F.cd.pot || 0) <= F.now0 + F.t) { F.cd.pot = F.now0 + F.t + 120; G.take(s.c, p, 1); const o = G.CONS[p]; if (o.t === 'mp' && s.form) F.mana2 = Math.min(s.mana, F.mana2 + o.amt); else if (o.t === 'mp') F.r = Math.min(s.mana, F.r + o.amt); else heal(F, o.amt); } }
    const act = G.RACES[s.c.race].act; if (act && (F.cd.race || 0) <= F.now0 + F.t && F.t > 1) { F.cd.race = F.now0 + F.t + act.cd; buff(F, act.n, act.dur, G.parseFx(act.fx)); }
    let did = 0;
    for (const a of s.known) { if (!ready(F, a)) continue; const ct = (a.ct || 0) - V(F, 'ct.' + a.n), g = a.gcd === 0 ? 0 : s.res === 'energy' ? 1 : 1.5;
      if (ct > 0) { F.cast = {a, start:F.t, end:F.t + Math.max(1, ct) / hasteM}; F.gcd = F.cast.end; did = 1; break; }
      fire(F, a); if (g) { F.gcd = F.t + g / (s.caster ? hasteM : 1); did = 1; break; } }
    if (!did && !F.cast) { if (wand) { F.cast = {wand:1, a:{n:'Shoot'}, start:F.t, end:F.t + s.rg.spd}; F.gcd = F.cast.end; } else F.gcd = F.t + .25; }
  }
  if (F.m.hp <= 0) nextFoe(F); if (!F.over && F.hp <= 0) F.over = 'lose';
  return dt;
};

// ---------- power rating: what a character brings to a group ----------
G.rate = c => {
  const save = [c.hp, c.mp, c.cds, c.t]; const s = G.sheet(c); let dps = 0;
  const N = 2, T = 100;
  for (let i = 0; i < N; i++) { c.cds = {}; const m = newMob('Dummy', 'Humanoid', Math.min(63, c.lvl + 1)); m.max = m.hp = 1e9; m.dummy = 1; m.group = s.S.role !== 'tank'; const F = G.startFight(s, {...m}, {cds:{}, hp:s.hp, mp:s.mana}); F.now0 = 0; let g = 0; while (F.t < T && g++ < 4000) { F.m.hp = F.t > T * .8 ? 1.5e8 : 1e9; if (G.stepFight(F, 1e9) < 0) break; } dps += F.dealt / F.t / N; }
  [c.hp, c.mp, c.cds, c.t] = save; if (!save[2]) delete c.cds;
  let hps = 0; const pool = s.mana / 150 + s.regenC + s.regenOOC * .25;
  for (const a of Object.values(G.ABIL[c.cls])) if (a.k === 'h' && G.knows(c, a)) { const [v, m] = rank(a, c.lvl), h = (v + (a.co || 0) * s.healp * Math.min(1, .4 + c.lvl / 50)) * s.healm * (1 + s.scrit / 200) * (1 + (s.b['ab.' + a.n] || 0) / 100), ct = Math.max(1.5, (a.ct || 1.5) - (s.b['ct.' + a.n] || 0), (a.cd || 0) * .6), cost = m * (1 - (s.b.healcost || 0) / 100); hps = Math.max(hps, Math.min(h / ct * (1 + s.haste / 100), h / cost * pool * 1.6)); }
  const avoid = 1 - Math.min(75, 5 + s.dodge + s.parry) / 100, blk = s.block ? 1 - Math.min(60, s.block) / 100 * .3 : 1;
  const ehp = s.hp / (1 - armorDR(s.armor, c.lvl)) / avoid / blk / (1 - Math.min(60, s.dr) / 100);
  return {dps:Math.round(dps * 10) / 10, hps:Math.round(hps * 10) / 10, ehp:Math.round(ehp), hp:s.hp, il:s.ilvl};
};
// What a well-played, level-appropriate character does (measured from this engine; see tests/balance.js)
const REF = {dps:[[10,16],[20,40],[30,75],[40,130],[50,195],[60,280]], hps:[[10,17],[20,48],[30,92],[40,170],[50,285],[60,400]], ehp:[[10,700],[20,1700],[30,3200],[40,6000],[50,9300],[60,12800]]};
G.REF = REF; G.ref = (k, l) => lerpT(REF[k], l);
G.myRate = c => { const k = [c.lvl, c.spec, c.ts, c.plan?.poison, c.plan?.pet, JSON.stringify(c.eq), JSON.stringify(c.ench), JSON.stringify(c.tal[c.ts]), JSON.stringify(c.rot[c.cls + c.spec] || 0), c.camp && c.camp.until > c.t, c.buff.flask && c.buff.flask.until > c.t, c.buff.elixir && c.buff.elixir.until > c.t].join(); if (c._rk !== k) { c._rk = k; c._rt = G.rate(c); } return c._rt; };

// ---------- groups ----------
const NPCN = {tank:['Brannok','Thessa','Hargrim','Odelle'], heal:['Maren','Ysolde','Tuvak','Pelle'], dps:['Korrin','Vexa','Dunstan','Ilyra','Rasko','Nim','Fenwick','Sable','Jorun','Tamsin','Grik','Lorelei','Osric','Zuri','Bram','Hask']};
const CLSFOR = {tank:['warrior','paladin','druid'], heal:['priest','druid','shaman','paladin'], dps:['mage','rogue','hunter','warlock','warrior','shaman','priest']};
G.party = (c, d, friends = []) => { // friends: armory snapshots {n,cls,role,lvl,rate}
  const size = d.raid ? d.size : 5, want = d.raid ? {tank:Math.max(2, Math.round(size / 10)), heal:Math.round(size / 5)} : {tank:1, heal:1}; want.dps = size - want.tank - want.heal;
  const out = [{n:c.name, cls:c.cls, role:G.spec(c).role, me:1, ...G.myRate(c)}]; const left = r => want[r] - out.filter(x => x.role === r).length;
  for (const f of friends) if (left(f.role) > 0 && f.lvl >= d.lo && out.length < size) out.push({n:f.n, cls:f.cls, role:f.role, friend:1, dps:f.rate.dps, hps:f.rate.hps, ehp:f.rate.ehp});
  const lv = clamp(c.lvl, d.lo, d.hi), pw = d.raid ? .97 * Math.max(.8, (G.myRate(c).il / 60)) ** 1.1 : .96;
  for (const r of ['tank','heal','dps']) for (let i = 0; left(r) > 0; i++) out.push({n:NPCN[r][i % NPCN[r].length] + (i >= NPCN[r].length ? ' II' : ''), cls:CLSFOR[r][i % CLSFOR[r].length], role:r, npc:1, dps:G.ref('dps', lv) * pw * (r === 'dps' ? 1 : r === 'tank' ? .4 : .15), hps:r === 'heal' ? G.ref('hps', lv) * pw : 0, ehp:G.ref('ehp', lv) * pw * (r === 'tank' ? 1 : .45)});
  return out;
};
G.encounter = (d, i, boss, party) => { // one pull
  const lv = d.raid ? 60 : Math.round((d.lo * .55 + d.hi * .45)), nd = party.filter(p => p.role === 'dps').length, nh = party.filter(p => p.role === 'heal').length, nt = party.filter(p => p.role === 'tank').length;
  const hard = d.raid ? (d.size === 10 ? 1 : d.size === 20 ? 1.05 : 1.05) + i / d.bosses.length * .12 : .97 + i / d.bosses.length * .1, dur = boss ? d.raid ? 240 : 85 : 40;
  const P = G.ref('dps', lv) * (nd + nt * .4), hp = P * hard * dur;
  const share = party.reduce((a, p) => a + (p.role === 'tank' ? p.ehp : 0), 0) / nt;
  return {n:boss ? d.bosses[i].n : 'Trash', boss, i, hp, max:hp, t:0, dur, tank:share, tmax:share, grp:G.ref('ehp', lv) * .45 * (nd + nh), gmax:G.ref('ehp', lv) * .45 * (nd + nh), dtps:G.ref('hps', lv) * nh * hard * (boss ? 1 : .9), mana:boss ? 1 : 1};
};
const groupTick = (E, party) => {
  let dps = 0, hps = 0; for (const p of party) { dps += p.role === 'dps' ? p.dps : p.role === 'tank' ? p.dps * (p.me ? 1 : 1) : p.dps * .15; if (p.role === 'heal') hps += p.hps; }
  E.t++; const rage = E.t > E.dur * 1.7 ? 1 + (E.t - E.dur * 1.7) / 12 : 1;
  E.hp -= dps * rnd(.75, 1.25); E.tank -= E.dtps * .72 * rnd(.2, 1.8) * rage * (R() < .04 && E.boss ? 2.2 : 1); E.grp -= E.dtps * .28 * rnd(0, 2) * rage;
  let h = hps * rnd(.8, 1.2); const tneed = E.tmax - E.tank, a = Math.min(tneed, h * .85); E.tank += a; h -= a; E.grp = Math.min(E.gmax, E.grp + h); E.dps = dps; E.hps = hps;
  return E.hp <= 0 ? 'win' : E.tank <= 0 || E.grp <= 0 ? 'lose' : '';
};
G.week = ms => Math.floor((ms / 1000 - 1798556400 + 604800 * 60) / 604800); // raids reset Tuesday 7:00 Pacific
G.minIlvl = d => d.raid ? {10:52, 20:58, 40:56}[d.size] : 0;
G.canEnter = (c, d) => c.lvl < d.lo ? `Requires level ${d.lo}` : d.need && !c.done[d.need] ? `Requires the ${d.need}` : d.raid && G.myRate(c).il < G.minIlvl(d) ? `Raid leaders want item level ${G.minIlvl(d)}; you have ${G.myRate(c).il}` : d.raid && d.bosses.every(b => c.locks[b.n] === G.week(c.t * 1000)) ? 'Cleared this week' : '';

// ---------- activities ----------
G.setAct = (c, a) => { c.act = a; if (a && !a.t) c.act = null; c.ph = null; c.F = null; c.E = null; if (a) c.ses = {t0:c.t, xp:0, gold0:c.gold, kills:0, deaths:0, loot:{}, k:a.t}; };
G.zoneOK = (c, z) => (z.f === 'B' || z.f === c.f || (z.f === 'S' && /^sky/.test(c.race))) && c.lvl >= z.lo - 2;
// Each side's quests in a zone, in playthrough order. Real hunting quests take the slots nearest their level;
// the rest are open slots, spent on whatever creatures of that level live there. The number of quests never changes, so saves stay valid.
for (const z of G.ZONES) {
  const d = G.ZQ[z.n]; z.lo = d.lo; z.hi = d.hi; z.all = d.all.map(i => G.MOB[i]); z.qs = {};
  for (const f of ['A','H']) {
    const real = (d[f] || []).map(([n, lvl, aim, near]) => ({n, lvl, aim:aim.map(i => G.MOB[i]), near:near.map(i => G.MOB[i])})), open = Array.from({length:z.q}, (_, i) => d.lo + (d.hi - d.lo) * i / Math.max(1, z.q - 1));
    for (const s of real) open.splice(open.reduce((b, l, i) => Math.abs(l - s.lvl) < Math.abs(open[b] - s.lvl) ? i : b, 0), 1);
    const L = []; for (const s of real) { while (open.length && open[0] < s.lvl) L.push({lvl:Math.round(open.shift())}); L.push(s); } z.qs[f] = [...L, ...open.map(l => ({lvl:Math.round(l)}))];
  }
}
// Authored opening hunts use actual local creature IDs, not the indices of
// G.MOB. Keep the zone counters intact for characters already on the road.
const openings = {
  'n_1':[
    [1,'The Missing Flock','Old Greyjaw'],[2,'Wax on the Well Rope','Tallow Jack'],
    [3,'Tracks Inside the Fence','The White Wolf'],[4,'The Stolen Bell','Clapper Tom'],
    [5,'A Toll on the Bridge','Red Rafe'],[6,'The Tunnel Under the Inn','Molefinger'],
    [4,'The Last Lantern','Wick the Blind'],[5,'Cut the Purse Strings','The Tollmaster']],
  'n_2':[
    [33,'Blood in the Snow','Old Splitpaw'],[34,'Howls at the Pass','Rimefang'],
    [35,'Rooting for Powder','Black Tusk'],[36,'The Missing Powder Kegs','Fusebite'],
    [37,'Blue Fire','Hailcaller'],[38,'The Broken Gate','Irontooth'],
    [36,'Smoke on the Ridge','Ashfoot'],[38,'Break the Siege','The Ramkeeper']],
  'n_5':[
    [198,'Tusks in the Dust','Flintback'],[198,'The Red Wallow','Sow of the Salt Flats'],
    [199,'A Sting in the Heel','Needletail'],[199,'The Egg Thief','Amberclaw'],
    [200,'Ash in the Water','The Cinder Imp'],[201,'Hounds of the Ravine','Sulfur Fang'],
    [200,'The Burning Cairn','Embertongue'],[201,'The Last Chain','The Unleashed']],
  'n_6':[
    [253,'A Trail of Feathers','Quillfoot'],[253,'The Trampled Fields','Thunderbeak'],
    [254,'Eyes in the Grass','Nightpelt'],[256,'The Stampede','Scar Tusk'],
    [255,'Spears at the Well','Quilljaw'],[257,'The Dry Spring','Dustrattle'],
    [258,'The War Herd','Bronzeback'],[257,'Call Down the Rain','The Cloud Thief']],
  'n_3':[
    [79,'Thistles in the Orchard','Red Snout'],[80,'Claws on the Door','Velvet Paw'],
    [81,'Uprooted','Old Mossback'],[82,'The Stolen Seeds','Pip the Pilferer'],
    [83,'Silk on the Bough','Spindle'],[84,'The Hollow Tree','Barkbite'],
    [83,'A Thousand Eyes','The Widow'],[84,'The Poisoned Grove','The Root Eater']],
  'n_7':[
    [291,'Six Feet Too Shallow','The Gravedigger'],[293,'Bells at Dusk','Bellwing'],
    [294,'The Open Crypt','The Undertaker'],[296,'A Key of Bone','Old Knuckles'],
    [295,'Silk Shrouds','Pale Spinner'],[298,'The Empty Chapel','Brother Flint'],
    [300,'A Web of Lies','The Crypt Spider'],[299,'The Last Sermon','The Red Deacon']],
  'n_4':[
    [133,'Claw Marks in the Grove','Needlebeak'],[134,'The Swarm','Bluewing'],
    [135,'A Nest of Glass','The Glass Queen'],[136,'Voices in the Gale','The North Wind'],
    [137,'The Broken Vane','Gale Reader'],[138,'A Den of Bones','Rainpelt'],
    [139,'Carrion on the Wind','Stormclaw'],[140,'The Heart of the Storm','The Lightning Rod']]
};
// The regional finale offers a lasting choice between damage and recovery.
// Stable named item ids let a trophy keep its origin after a save or trade.
const trophies = {
  'n_1': ["Tollmaster's Signet", "Greyjaw's Last Fang"],
  'n_2': ['Powderburn Band', 'Ramkeeper’s Bell'],
  'n_5': ['Cinderbrand Ring', 'Unbroken Chain'],
  'n_6': ['Bronzeback Coil', 'Raincaller’s Beads'],
  'n_3': ['Thornwoven Band', 'A Seed in Amber'],
  'n_7': ['Red Deacon’s Seal', 'Bellwing’s Wishbone'],
  'n_4': ['Ring of Fused Sand', 'Lightning in Glass']
};
G.TROPHIES = Object.create(null);
G.PARACHUTE = 'Skyfall Harness';
G.TROPHIES[G.PARACHUTE] = {s:'tr', il:65, req:60, q:4, bop:true, st:{sta:12},
  fx:['Equip to jump from a raven at any point. The parachute opens automatically and lands you on foot. Reusable.']};
for (const [ring, necklace] of Object.values(trophies)) {
  G.TROPHIES[ring] = {s:'fi', il:8, req:3, q:3, bop:true, st:{ap:4, sp:2}};
  G.TROPHIES[necklace] = {s:'ne', il:8, req:3, q:3, bop:true, st:{sta:3, spi:2}};
}
const stages = [
  // regular kills before the leader, leader trait, reward alternatives
  [5,'fury','ha','wr'], [7,'guard','wa','ba'], [7,'drain','wp','le'], [9,'fury','ch','ha'],
  [9,'guard','wr','wa'], [10,'drain','le','ba'], [10,'fury','wp','ch'], [12,'guard','fi','ne']
];
for (const [zone, hunts] of Object.entries(openings)) {
  const z = G.ZONE[zone];
  for (const list of Object.values(z.qs)) hunts.forEach(([id,n,leader],i)=>{
    const mob = z.all.find(m=>m[0]===id);
    if (!list[i] || !mob) return;
    const [need,trait,...slots] = stages[i];
    list[i] = {...list[i], n, aim:[mob], near:[], leader, need, trait, slots,
      trophies:i===hunts.length-1 ? trophies[zone] : null};
  });
}
// A mount acquisition is not a kill order. Other gaps in the source data
// become named patrols, without inventing a specific target to kill.
for (const z of G.ZONES) for (const list of Object.values(z.qs)) for (const s of list) {
  if (s.n === 0) { delete s.aim; delete s.n; }
  if (!s.n) s.n = 'Patrol '+z.n;
}
G.huntProgress = (c,z,q) => Math.min(q.s.need ?? 14,c.qz===z.n ? c.qk || 0 : 0);
// Match the actual fighting style, including the melee hunter and druid
// forms. The second weapon offer fills the complementary slot when possible.
const huntWeapons = {
  warrior:{'2h':['S','A'], dw:['s','a'], shield:['s','sd']},
  paladin:{'2h':['M','S'], shield:['m','sd']},
  hunter:{'2h':['P','A'], ranged:['ra','gu']},
  rogue:{dagger:['d','d'], dw:['s','a']},
  shaman:{'2h':['A','M'], shieldc:['m','sd']},
  druid:{staff:['T','T'], cat:['T','M'], bear:['M','T']}
};
// Aggressive versus defensive suffixes, even when both slots are empty.
const huntSuffix = (c, offensive = false) => {
  if (G.weights(c).int) return offensive ? 9 : 3; // spell power or spirit
  return offensive ? 4 : /hunter|rogue/.test(c.cls) ? 1 : 0;
};
G.huntRewards = (c,q) => {
  if (q.s.trophies) return q.s.trophies;
  const arm = [...'pmlc'].find(a=>G.usable(c.cls,c.lvl,{arm:a}));
  const weapons = huntWeapons[c.cls]?.[G.spec(c).auto] || ['T','wa2'];
  const il = 5 + Math.floor(q.i/2);
  return q.s.slots.map((k,i)=>{
    const slot = k==='wp' ? weapons[q.i===2 ? 0 : 1] : k;
    const armor = ['ch','le','wa','wr','ha'].includes(slot) ? arm : '-';
    return 'g/'+slot+'/'+armor+'/'+il+'/'+huntSuffix(c,i===0)+'/2';
  });
};
G.huntReward = (c,z,q) => {
  const ids = G.huntRewards(c,q), pref = c.reward;
  if (pref?.zone===z.n && pref.index===q.i && [0,1].includes(pref.pick)) return ids[pref.pick];
  const score = id => G.upgrade(c,id)?.d ?? -Infinity;
  return score(ids[1])>score(ids[0]) ? ids[1] : ids[0];
};
// A double bounty is bought once per zone and quest, and only before
// the named fight. The choice outlives transient fight state on reload.
G.huntTrial = (c, z, q) => {
  const paid = c.trials?.[z.n];
  const leader = c.ph?.k === 'fight' && !c.F?.over && c.F?.m.trait && c.F.m.hunt === q.i;
  if (paid?.index !== q.i) return leader ? 'closed' : 'open';
  if (paid.failed) return 'failed';
  return leader ? 'fighting' : 'armed';
};
G.forfeitTrial = c => {
  const m = c.F?.m, trial = c.trials?.[m?.challenge];
  if (!m?.challenge || trial?.index !== m.hunt || trial.failed) return;
  trial.failed = true;
  G.log(c, 'Double bounty lost against ' + m.n + '. The next attempt is a normal hunt.', 'warn');
};
G.huntPairs = (c,z,q) => c.trip?.pairs?.zone === z.n && c.trip.pairs.index === q.i;
const midLvl = m => (m[3] + m[4]) / 2;
const living = (z, l) => { const a = z.all.filter(m => !m[5] && Math.abs(midLvl(m) - l) <= 1.5); return a.length ? a : [...z.all].sort((a, b) => Math.abs(midLvl(a) - l) - Math.abs(midLvl(b) - l)).slice(0, 4); };
// What the character meets next: mostly the quest's own creatures, some of their neighbours, and a named target only for the last kill.
G.meet = (c, z, q) => {
  if (c.only) { const m = pick(c.only); return newMob(m[1], m[2], ri(m[3], Math.max(m[3], Math.min(m[4], c.lvl + 2)))); }
  if (q?.s.leader) {
    const {aim, leader, need, trait} = q.s, m = aim[0];
    const lvl = Math.min(c.lvl+1,Math.max(m[3],Math.min(c.lvl,m[4])));
    if (G.huntProgress(c,z,q)<need) return newMob(m[1],m[2],lvl,{o:{hunt:q.i}});
    const level = Math.max(lvl,Math.min(c.lvl, q.lvl+2));
    const challenge = G.huntTrial(c,z,q)==='armed' ? z.n : null;
    return newMob(leader,m[2],level,{hp:(q.i===7?1.95:1.55)*(challenge?1.5:1),dps:1.1,
      o:{elite:1,hunt:q.i,trait,model:m[1],challenge}});
  }
  const s = q && q.s, last = c.qz === z.n && (c.qk || 0) >= 13; let a;
  if (s && s.aim && Math.max(...s.aim.map(m => m[4])) >= c.lvl - 4) {
    const one = s.aim.filter(m => m[5] && m[3] <= c.lvl + 2), many = s.aim.filter(m => !m[5] && m[3] <= c.lvl + 2);
    a = last && one.length ? one : many.length && (R() < .8 || !s.near.length) ? many : s.near.filter(m => m[3] <= c.lvl + 2);
  }
  if (!a || !a.length) a = living(z, q ? clamp(q.lvl, c.lvl - 3, c.lvl + 1) : c.lvl - 1).filter((m, i, a) => m[3] <= c.lvl + 2 || !a.some(x => x[3] <= c.lvl + 2));
  const m = pick(a); return newMob(m[1], m[2], ri(m[3], Math.max(m[3], Math.min(m[4], c.lvl + 2))));
};
// The zone whose next quest is closest to the character's level, leaning toward where players of that race usually are by then
G.onRoute = (c, z) => (G.ROUTE[c.race] || []).some(([n, a, b]) => n === z.n && c.lvl >= Math.floor(a) && c.lvl <= Math.ceil(b));
G.bestZone = c => G.ZONES.filter(z => G.zoneOK(c, z) && z.hi >= c.lvl - 1).map(z => { const q = G.nextQuest(c, z); return [q ? 100 - Math.abs(c.lvl - q.lvl) + (G.onRoute(c, z) ? 6 : 0) : z.hi < c.lvl ? -50 : 0, z]; }).sort((a, b) => b[0] - a[0]).map(x => x[1])[0];
G.questXP = q => Math.round((45 + 5 * q) * (5.5 + q * .27));
G.nextQuest = (c, z) => { const i = c.zones[z.n] || 0, s = z.qs[c.f][i]; return s && s.lvl <= c.lvl + 3 ? {i, lvl:s.lvl, n:s.n, s} : null; };
const cloth = l => l < 16 ? 'n_3934' : l < 27 ? 'n_3935' : l < 39 ? 'n_3936' : l < 51 ? 'n_3937' : 'n_3938';
// Species without a matching ingredient earn provisions from the inn.
const meat = (name,l) => {
  const of = (G.LOOKS[name] || [])[7]; // w wolf, b boar, r bear, k the big herd beasts
  if (of === 'w') return {ids:[l < 36 ? 'n_3971' : 'n_3975']};
  if (of === 'b') return {ids:['n_3972']};
  if (of === 'r') return {ids:['n_3976']};
  if (of === 'k') return {ids:['n_3974']};
  const ids = l < 12 ? ['n_3971','n_3972'] : [l < 25 ? 'n_3976' : l < 36 ? 'n_3974' : 'n_3975'];
  return {ids, source:'Innkeeper’s provisions'};
};
// A relic is attuned at the inn. Unbanked copies travel with this trip only.
// One rank per return keeps the decision to turn back meaningful.
G.RELICS = {
  fang:{n:'Moonfang', art:0, types:['Beast'], cap:20, effect:r => 'Recover ' + r + '% of maximum health after each outdoor kill.'},
  candle:{n:"The Rat King's Candle", art:1, types:['Humanoid'], cap:25, effect:r => 'Find ' + (10*r) + '% more coin on outdoor creatures.'},
  key:{n:'Thorn Key', art:2, types:['Undead','Demon'], cap:30, effect:r => 'Outdoor gear drops are ' + (25*r) + '% more frequent.'},
  eye:{n:'Storm Eye', art:3, types:['Elemental','Dragon'], cap:35, effect:r => 'Spend ' + (10*r) + '% less time searching between outdoor fights.'}
};
G.attuned = (c, k) => c.duty?.relic === k ? c.relics?.[k] || 0 : 0;
G.relicFor = type => Object.keys(G.RELICS).find(k => G.RELICS[k].types.includes(type));
G.relicLimit = (c,k) => G.RELICS[k].cap * (1 + (c.relics?.[k] || 0));
// The first Road quest teaches banking. If the haul is lost, a beast or
// another quest can replace the fang. Never grant a second copy on this trip.
const firstRelic = c => {
  const t = c.trip;
  if (!c.relicLesson || !t || t.relics?.includes('fang')) return;
  c.relicLesson = 'found';
  (t.relics ||= []).push('fang');
  (t.found ||= {}).fang = c.t;
  c._drop.relic = 'fang';
  G.log(c, 'Moonfang found. Bring it home to heal after outdoor kills.', 'loot');
};
const rollRelic = (c,m) => {
  if (c.relicLesson) {
    if (c.relicLesson === 'found' && m.type === 'Beast') firstRelic(c);
    return;
  }
  const t = c.trip, k = G.relicFor(m.type);
  if (!t || !k || t.relics?.includes(k) || c.relics?.[k] >= 3) return;
  const progress = c.tracks ||= {}, limit = G.relicLimit(c,k);
  progress[k] = (progress[k] || 0) + 1;
  if (progress[k] < limit && R() >= 1/limit) return;
  (t.trackBefore ||= {})[k] = progress[k] - 1;
  progress[k] = 0;
  (t.relics ||= []).push(k); (t.found ||= {})[k] = c.t;
  c._drop.relic = k;
  G.log(c, 'Found ' + G.RELICS[k].n + '. Bring it to an inn.', 'loot');
};
G.preyDrops = (c, m) => {
  const [, name, type, lo, hi] = m, ids = new Set();
  let source;
  const clothMob = /^(Humanoid|Undead)$/.test(type);
  for (let l = lo; l <= Math.max(lo, Math.min(hi, c.lvl + 2)); l++) {
    if (clothMob) {
      for (let i=-2;i<=1;i++) ids.add(cloth(l+i));
      if (l >= 52) ids.add('n_3939');
    } else if (type === 'Beast') {
      const reward = meat(name,l);
      source = reward.source;
      for (const id of reward.ids) ids.add(id);
    }
  }
  return {ids:[...ids], source, chance:clothMob ? (c.camp?.until > c.t && c.camp.obj.includes('cloth') ? 50 : 38) : type === 'Beast' ? 30 : 0};
};
const killLoot = (c, m, z, k = 1) => { // k: how much this one is worth
  const L = m.lvl, bo = G.RACES[c.race].treasure ? 1.05 : 1; c.gold += Math.round((2 + L * 1.6 + L * L * .1) * rnd(.5, 1.5) * bo * k * (1 + .1 * G.attuned(c, 'candle')));
  const hum = m.type === 'Humanoid' || m.type === 'Undead', wheel = c.camp && c.camp.until > c.t && c.camp.obj.includes('cloth');
  if (hum && R() < (wheel ? .5 : .38) * k) { const n = ri(1, 2), k = L >= 52 && R() < .015 ? 'n_3939' : cloth(L + ri(-2, 1)); G.give(c, k, n); c.ses.loot[k] = (c.ses.loot[k] || 0) + n; }
  if (m.type === 'Beast' && R() < .3 * k) {
    const {ids,source} = meat(m.model || m.n,L), k = ids.length > 1 ? pick(ids) : ids[0];
    G.give(c,k,1);
    if (source) c._drop.rows.find(r=>r.id===k).source = source;
    c.ses.loot[k] = (c.ses.loot[k] || 0) + 1;
  }
  if (m.type === 'Beast' && c.prof.Skinning && !G.toolNeeded(c,'Skinning')) { const n = G.NODES.filter(n => n.p === 'Skinning' && n.s <= c.prof.Skinning.s && n.lv <= L + 6).pop(); if (n && R() < .7) nodeYield(c, n); }
  for (const p of ['Mining','Herbalism']) if (c.prof[p] && !G.toolNeeded(c,p) && R() < .07) { const n = G.NODES.filter(n => n.p === p && n.s <= c.prof[p].s && n.lv <= L + 6).pop(); if (n) nodeYield(c, n); }
  const r = R() / k / (1 + .25 * G.attuned(c, 'key')); if (r < .022) G.loot(c, G.randomGear(Math.max(4, L + ri(0, 4)), r < .00005 ? 4 : r < .0009 ? 3 : 2));
};
const die = (c, F) => {
  c.st.deaths++; c.ses.deaths++; const re = 1 - (c.perks.n_5410 || 0) * .08, safe = c.camp && c.camp.until > c.t && c.camp.obj.includes('repair'), cost = safe ? 0 : Math.min(c.gold, Math.round(c.lvl ** 1.9 * 2.5 * re)); c.gold -= cost; delete c.buff.food;
  G.log(c, `You died${F ? ` to ${F}` : ''}. Repairs cost`, 'bad', cost); c._d = 1;
  const s = c._s || G.sheet(c); c.hp = Math.round(s.hp * .5); c.mp = Math.round(s.mana * .5); return 75 / (1 + ((s.b.ghost || 0) + (c.perks['n_5409'] || 0) * 5) / 100);
};
const upkeep = c => { // auto-eat, auto-drink elixirs, picked by the player
  for (const k of ['food','elixir']) { const n = c.set[k]; if (n && c.bag[n] && !(c.buff[k] && c.buff[k].until > c.t)) G.use(c, n); }
  for (const k of ['food','elixir','flask']) if (c.buff[k] && c.buff[k].until <= c.t) { delete c.buff[k]; c._d = 1; }
  if (c.camp && c.camp.until <= c.t) { c.camp = null; c._d = 1; }
};
const sheetOf = c => { if (c._d || !c._s) { c._s = G.sheet(c); c._d = 0; } return c._s; };
G.cur = sheetOf;

// Pays for every creature that fell. Each one after the first is worth more, and so is a streak of fights you played yourself.
G.EXTRA = .6;
const spoil = (c, z, F, dead, bare) => { // bare: they went down with you, or before you ran. Experience only
  const s = F.s, first = dead[0]; if (!first) return 0; let extra = 0, xp = 0; const lead = dead.find(m => m.trait) || first, streak = c.trip && F.played ? 1 + .1 * Math.min(10, c.trip.streak || 0) : 1;
  if (!bare) { beginDrop(c, lead.n, lead.lvl, !!lead.trait); if (dead.length > 1) c._drop.pack = dead.length; }
  dead.forEach((m, i) => {
    const k = (i ? 1 + G.EXTRA : 1) * streak; c.st.kills++; c.ses.kills++; let base=G.mobXP(c.lvl,m.lvl)*k;
    if(c.trip?.party?.mate){
      const p=c.trip.party,share=Math.floor(base/2);
      p.shared=(p.shared||0)+share;
      base-=share;
    }
    xp+=G.addXP(c,base,1);
    const p = c.perks['n_5402'] || 0; if (!bare) c.hp = Math.min(s.hp, (c.hp ?? s.hp) + s.hp * p / 100); if (s.mana) c.mp = Math.min(s.mana, (c.mp || 0) + s.mana * (p + (s.b.mkill || 0)) / 100);
    if (!bare) {
      G.discover?.(c,z,m); tracks(c, m); killLoot(c, m, z, k);
      // A one-time starter bounty, separate from the creature's gear roll.
      if (c.trip && c.st.kills === 3 && c.lvl <= 2) G.loot(c, 'g/fe/' + [...'mlc'].find(a => G.usable(c.cls, c.lvl, {arm:a})) + '/5/' + huntSuffix(c) + '/2', 'Innkeeper’s bounty');
      rollRelic(c, m);
      const fang = G.attuned(c, 'fang');
      if (fang) {
        const before = c.hp ?? s.hp;
        c.hp = Math.min(s.hp, before + s.hp * .01 * fang);
        c._drop.healed = (c._drop.healed || 0) + c.hp - before;
      }
    }
    const q = F.tracking || bare ? null : G.nextQuest(c, z);
    if (q && (!q.s.leader || m.hunt === q.i)) {
      c.qk = Math.min(q.s.need ?? 14, G.huntProgress(c, z, q) + 1); c.qz = z.n;
      if (q.s.leader ? m.trait : c.qk >= 14) { c.qk = 0; c._drop.quest = q.n; extra = (q.s.leader ? 5 : 25) / (1 + s.speed / 100); questDone(c, z, q, m); firstRelic(c); }
    }
  });
  if (!bare && G.RACES[c.race].cannibal && c.hp < s.hp * .6 && (c.cann || 0) < c.t && dead.some(m => /Humanoid|Undead/.test(m.type))) { c.cann = c.t + 120; c.hp = Math.min(s.hp, c.hp + s.hp * .35); }
  F.xp = xp; return extra;
};
// What happens when a creature fight is over, however it was fought. False when the trip ended with it.
const endFight = (c, z, F) => {
  const s = F.s, T = c.trip, all = [F.m, ...F.adds, ...F.dead]; if (F.over === 'win' && !F.resolvedKills && !F.dead.includes(F.m)) F.dead.push(F.m);
  if (F.over !== 'win' && all.some(m => m.challenge && m.hp > 0)) G.forfeitTrial(c);
  if (F.over === 'win' || F.over === 'fled' || F.over === 'foe') {
    const extra = spoil(c, z, F, F.dead), tr = F.over === 'fled' ? G.road.fleeSec(c) : 10 * (1 - .1 * G.attuned(c, 'eye')) / (1 + s.speed / 100) + extra;
    c.ph = {k:F.over === 'fled' ? 'flee' : extra ? 'turnin' : 'travel', end:c.t + tr, tot:tr}; if (T) G.road.after(c, F); return true;
  }
  spoil(c, z, F, F.dead, 1); if (T && G.road.slain(c, F.killer || F.m)) return false;
  const g = die(c, (F.killer || F.m).n); c.ph = {k:'ghost', end:c.t + g, tot:g}; if (T) G.road.after(c, F); return true;
};
G.endFight = endFight;

// Each handler uses up to `max` seconds and returns how many it used.
const RUN = {
  zone(c, a, max) {
    const z = G.ZONE[a.z]; if (!z) { G.setAct(c, null); return 0; }
    if (!c.ph) c.ph = {k:'travel', end:c.t + 3, tot:3};
    if (c.ph.k !== 'fight') {
      const left = c.ph.end - c.t; if (left > max) { recover(c, max); return max; } recover(c, Math.max(0, left));
      const used = Math.max(0, left); c.t += used; upkeep(c); const s = sheetOf(c);
      if (c.hp == null) c.hp = s.hp; if (c.mp == null) c.mp = s.mana;
      const T = c.trip, low = T ? G.road.restAt(c) : .68;
      if (c.ph.k !== 'rest' && !(T && T.pick) && (c.hp < s.hp * low || (s.res === 'mana' && c.mp < s.mana * Math.min(.45, low)))) { const need = Math.max((s.hp * .98 - c.hp) / (s.hp * .045), s.res === 'mana' ? (s.mana * .95 - c.mp) / (s.mana * .045) : 0); c.ph = {k:'rest', end:c.t + need, tot:need, from:c.t}; c.t -= used; return used; }
      const [m, ...adds] = T ? G.road.nextPull(c, z) : [G.meet(c, z, G.nextQuest(c, z))];
      c.F = G.startFight(s, m, c, adds); c.F.now0 = c.t; c.F.live = a.live; if (T) G.road.begin(c, c.F); c.ph = {k:'fight'}; c.t -= used; return used;
    }
    const F = c.F; F.live = G.live; let used = 0;
    while (!F.over) { const d = G.stepFight(F, max - used); if (d < 0) { c.F.wait = max - used; return max; } used += d; if (c.trip) G.road.during(c, F, d); if (G.live && used > .001) break; }
    c.hp = F.hp; if (F.s.res === 'mana') c.mp = F.r; else if (F.s.form) c.mp = F.mana2;
    if (F.over) { c.t += used; endFight(c, z, F); c.t -= used; }
    return used;
  },
  inst(c, a, max) {
    const d = G.INST[a.n]; if (!c.ph) { const e = G.canEnter(c, d); if (e) { G.log(c, `${d.n}: ${e}`, 'warn'); G.setAct(c, null); return 0; } c.pt = G.party(c, d, a.friends); c.run = {b:0, p:0, wipes:0}; c.ph = {k:'travel', end:c.t + 60, tot:60}; }
    if (!c.run || !c.pt) { c.ph = null; return 0; }
    if (c.ph.k !== 'fight') {
      const left = c.ph.end - c.t; if (left > max) return max; const used = Math.max(0, left); c.t += used; upkeep(c); while (c.run.b < d.bosses.length && d.raid && c.locks[d.bosses[c.run.b].n] === G.week(c.t * 1000)) c.run.b++;
      if (c.run.b >= d.bosses.length) { c.ph = null; c.t -= used; if (d.raid || !a.loop) G.setAct(c, null); return used; }
      if (c.run.p === 0) { const me = c.pt.find(p => p.me); if (me) Object.assign(me, G.myRate(c), {role:G.spec(c).role}); }
      const trash = d.raid ? d.size === 40 ? 8 : 5 : 5; c.E = G.encounter(d, c.run.b, c.run.p >= trash, c.pt); c.ph = {k:'fight'}; c.t -= used; return used;
    }
    const E = c.E; let used = 0; c.frac = c.frac || 0;
    while (used + 1 - c.frac <= max) { used += 1 - c.frac; c.frac = 0; const o = groupTick(E, c.pt); if (o) { c.t += used; groupEnd(c, d, E, o); c.t -= used; return used; } if (G.live) return used; }
    c.frac += max - used; return max;
  },
  node(c, a, max) {
    const n = G.NODES[a.i], s = c.prof[n.p]; if (!s || s.s < n.s || G.toolNeeded(c,n.p)) { G.setAct(c, null); return 0; }
    const T = (n.p === 'Fishing' ? 18 : 16) / (1 + sheetOf(c).speed / 250) + 5; if (!c.ph) { c.ph = {k:'gather', end:c.t + T, tot:T}; }
    const left = c.ph.end - c.t; if (left > max) return max; c.ph = null; c.t += Math.max(0, left); const y = nodeYield(c, n); c.ses.kills++; if (G.live) c.got = y; upkeep(c); c.t -= Math.max(0, left); return Math.max(.01, left);
  },
  craft(c, a, max) {
    const r = G.RECIPES[a.r]; if (!G.canCraft(c, r) || a.left <= 0) { G.setAct(c, a.back || null); return 0; }
    if (!c.ph) { const T = G.craftTime(c, r); c.ph = {k:'craft', end:c.t + T, tot:T}; } const left = c.ph.end - c.t; if (left > max) return max;
    c.ph = null; a.left--; c.t += Math.max(0, left); doCraft(c, r); c.ses.kills++; if (G.live) c.got = [[r.n, r.q]]; c.t -= Math.max(0, left); return Math.max(.01, left);
  },
  bg(c, a, max) {
    if (c.lvl < 20) { G.setAct(c, null); return 0; } if (!c.ph) { const T = ri(660, 960); c.ph = {k:'bg', end:c.t + T, tot:T}; const r = G.myRate(c), q = r.dps / G.ref('dps', c.lvl) * .5 + r.ehp / G.ref('ehp', c.lvl) * .5; c.bgw = clamp(.5 + (q - .8) * .2, .35, .68); }
    const left = c.ph.end - c.t; if (left > max) return max; const win = R() < c.bgw; c.ph = null; const h = Math.round((win ? 420 : 170) * rnd(.85, 1.15) * (.4 + c.lvl / 100) * (1 + (c.perks['n_5411'] || 0) * .02));
    c.honor += h; c.st.bg++; if (win) c.st.wins++; c.ses.kills++; const xp = c.lvl < 60 ? Math.round(G.XP[c.lvl] * (win ? .03 : .012)) : 0; G.addXP(c, xp); G.log(c, `n_5455 Islands: ${win ? 'victory' : 'defeat'}. +${h} Honor`, win ? 'good' : 'warn'); G.legacy && G.legacy(c); return Math.max(.01, left);
  },
};
const recover = (c, dt) => { const s = sheetOf(c), rest = c.ph && c.ph.k === 'rest'; if (c.hp == null) c.hp = s.hp; if (c.mp == null) c.mp = s.mana; if (c.ph && c.ph.k === 'ghost') return; c.hp = Math.min(s.hp, c.hp + dt * (rest ? s.hp * .045 : s.hp * .004 + s.spi * .1)); c.mp = Math.min(s.mana, c.mp + dt * (rest ? s.mana * .045 : s.regenOOC)); };
// Preview and settlement share the same rule even at the level cap.
G.questPay = (c,q) => {
  const over=Math.max(0,c.lvl-q.lvl-5);
  const xp=c.lvl>=60?0:Math.round(G.questXP(q.lvl)*Math.max(.1,1-over*.2));
  const cap=c.lvl>=60 || (c.lvl===59 && c.xp+xp>=G.XP[59]);
  const gold=Math.round(40+3.2*q.lvl**1.9)*(cap?3:1);
  const quality=q.s.leader||((q.i+1)%4)?0:(q.i+1)%12===0?3:2;
  return {xp,gold,quality};
};
// The next fourth quest offers a weapon or a piece of armour in place
// of the normal random roll. No item id ever comes from the client.
G.patrolOffer=(c,z,i)=>{
  const index=Math.floor(i/4)*4+3, s=z.qs[c.f]?.[index];
  if(!s||s.leader||i<0||index>=z.q)return null;
  const il=Math.max(5,s.lvl+2), quality=(index+1)%12===0?3:2;
  const arm=[...'pmlc'].find(a=>G.usable(c.cls,c.lvl,{arm:a}));
  const weapon=huntWeapons[c.cls]?.[G.spec(c).auto]?.[0]||'T';
  const armor=['le','ha','ch','fe','wr','wa'][(index-3)/4%6];
  const ids=[weapon,armor].map((slot,k)=>'g/'+slot+'/'+(k?arm:'-')+'/'+il+'/'+huntSuffix(c,!k)+'/'+quality);
  if(!ids.every(id=>G.item(id)&&G.usable(c.cls,c.lvl,G.item(id))))return null;
  const saved=c.commission;
  return {index,ids,pick:saved?.zone===z.n&&saved.index===index?saved.pick:null};
};
const questDone = (c, z, q, m) => {
  G.storyWin?.(c,z,q); c.zones[z.n] = q.i + 1; c.st.quests++; const pay=G.questPay(c,q), xp=G.addXP(c,pay.xp), g=pay.gold; c.gold+=g; G.log(c, `${q.n ? `Quest complete: ${q.n}.` : `Quest complete in ${z.n}.`} ${xp ? `+${xp.toLocaleString('en-US')} XP,` : ''}`, 'quest', g);
  if (q.s.leader) {
    const pick = G.huntReward(c,z,q), trial = c.trials?.[z.n];
    // Only the actual challenge mob can pay the bonus. Quest advancement
    // and both rows are committed together, never by opening a loot window.
    const paid = trial?.index === q.i;
    const won = paid && !trial.failed && m?.challenge === z.n;
    G.loot(c,pick,paid && !won ? 'Bounty · Challenge lost' : 'Bounty');
    if (won) {
      const other = G.huntRewards(c,q).find(id=>id!==pick);
      G.loot(c,other,'Double bounty');
      c.st.doubleBounties = (c.st.doubleBounties || 0) + 1;
    }
    if (paid) {
      c._drop.challenge = won ? 'won' : 'lost';
      delete c.trials[z.n];
    }
    delete c.reward;
    if (G.huntPairs(c,z,q)) delete c.trip.pairs;
  } else if (pay.quality) {
    const offer=G.patrolOffer(c,z,q.i);
    const chosen=offer?.ids[offer.pick];
    const item=chosen||G.randomGear(Math.max(5,q.lvl+2),pay.quality,c.cls,G.weights(c),c.lvl);
    G.loot(c,item,chosen?'Patrol commission':'Quest reward:');
    if(c.commission?.zone===z.n && c.commission.index===q.i)delete c.commission;
  }
  if (q.i + 1 === z.q) { G.log(c, `${z.n} is complete.`, 'ding'); G.legacy && G.legacy(c); }
  if (z.n === 'n_37' && q.i + 1 === z.q && c.lvl >= 55) { c.done['n_86'] = 1; G.log(c, 'You forge the n_86. n_295 awaits.', 'ding'); }
};
G.wantsLoot = (c, id) => { const it = G.item(id); return G.usable(c.cls, c.lvl, it) && G.score(c, it) > 0 && G.upgrade(c, id) && G.upgrade(c, id).pct > -35; };
const groupEnd = (c, d, E, o) => {
  c.E = {...E, over:o}; const lv = d.raid ? 60 : Math.round((d.lo + d.hi) / 2);
  if (o === 'lose') { c.run.wipes++; G.log(c, `Wipe on ${E.boss ? E.n : 'trash'} (${Math.max(1, Math.round(E.hp / E.max * 100))}% left).`, 'bad'); const g = die(c) + 30; if (c.run.wipes >= 5) { G.log(c, `The group disbands. ${d.n} was too hard for this party.`, 'warn'); G.setAct(c, null); return; } c.ph = {k:'ghost', end:c.t + g, tot:g}; return; }
  beginDrop(c, E.boss ? d.bosses[c.run.b].n : E.n || d.n, lv, !!E.boss);
  const n = E.boss ? 3 : 4; let x = 0; if (!d.raid) x = G.mobXP(c.lvl, lv) * 2 * n * 1.4 / 5 * .6 * 1.9; G.addXP(c, x, 1); c.ses.kills += n; c.st.kills += n; c.gold += Math.round((lv ** 2 * .1 + lv * 2) * n * rnd(.6, 1.2) * (d.raid && E.boss ? 25 : 1));
  if (!E.boss) { c.run.p++; if (R() < .08 && !d.raid) G.loot(c, G.randomGear(lv + ri(1, 4), 2)); if (R() < .6) { const k = cloth(lv); G.give(c, k, ri(1, 3)); } }
  else {
    const b = d.bosses[c.run.b]; if (d.raid) c.locks[b.n] = G.week(c.t * 1000); G.log(c, `${b.n} is defeated.`, 'good'); if (d.raid && b.loot.length) c.st.raid = (c.st.raid || 0) + 1;
    const drops = [...b.loot].map(n => [R() ** (1 / ((b.w && b.w[n]) || 10)), n]).sort((x, y) => y[0] - x[0]).map(x => x[1]).slice(0, d.raid ? d.size === 40 ? 4 : 2 : 1);
    for (const id of drops) { const it = G.item(id), want = G.wantsLoot(c, id), ch = d.raid ? (want ? .4 : .03) : want ? .55 : .15; const mine = ri(1, 100), other = ri(1, 100); if (R() < ch) G.loot(c, id, `You won (${want ? 'Need' : 'Greed'} ${Math.max(mine, other)}):`); else {
      const winner = pick(c.pt.filter(p => !p.me)).n;
      c._drop.rows.push({id, n:1, lost:true, outcome:winner + ' won'});
      G.log(c, winner + ' won', '', 0, id);
    } }
    if (d.raid && E.boss) {
      c.emb = (c.emb || 0) + 1;
      if(c.lvl>=60&&!c.st.skyfall){
        c.st.skyfall=1;
        G.loot(c,G.PARACHUTE,'First level 60 raid victory');
      }
    }
    c.run.b++; c.run.p = 0; c.run.wipes = 0;
    if (c.run.b >= d.bosses.length) {
      const first = !c.done[d.n]; c.done[d.n] = (c.done[d.n] || 0) + 1; c.st.dung++; G.log(c, `${d.n} cleared.`, 'ding');
      if (first && !d.raid) { const x = G.addXP(c, G.questXP(lv) * 5); G.log(c, `Dungeon quests turned in.${x ? ` +${x.toLocaleString('en-US')} XP` : ''}`, 'quest'); G.loot(c, G.randomGear(lv + 4, 3, c.cls, G.weights(c), c.lvl), 'Quest reward:'); }
      G.legacy && G.legacy(c); c.ph = {k:'travel', end:c.t + 45, tot:45}; if (d.raid || !a_loop(c)) { G.setAct(c, null); } else { c.run = {b:0, p:0, wipes:0}; } return;
    }
  }
  c.ph = {k:'travel', end:c.t + (E.boss ? 25 : 12), tot:E.boss ? 25 : 12};
};
G.sim = {RUN, die, upkeep, recover, nodeYield, killLoot, sheetOf, doCraft};
const a_loop = c => c.act && c.act.loop;

// Advance one character by `sec` seconds.
G.advance = (c, sec) => {
  let left = sec, guard = 0; c.st.played += sec; if (c.carry) { left += c.carry; c.carry = 0; }
  while (left > 1e-6 && guard++ < 3e6) {
    if (!c.act && c.trip) G.setAct(c, {t:'road'});
    if (!c.act) { G.road?.maintain?.(c); G.addRest(c, left); const s = sheetOf(c); c.hp = s.hp; c.mp = s.mana; c.t += left; upkeep(c); G.road?.maintain?.(c,null,c.t-left); break; }
    const before = c.act, u = RUN[c.act.t](c, c.act, left);
    if (c._drop) finishDrop(c);
    if (u >= left && c.F && c.act && /zone|road/.test(c.act.t) && c.ph && c.ph.k === 'fight' && !c.F.over && c.F.wait) { c.carry = c.F.wait; c.F.wait = 0; c.t += left - c.carry; break; }
    c.t += Math.min(u, left); left -= u; if (u === 0 && c.act === before && guard > 50 && guard % 1000 === 0 && !c.ph) break;
  }
};
// Transient fields never saved
G.clean = c => { const o = {}; for (const k in c) if (!/^(_|F$|E$|ph$|got$|run$|pt$|frac$|carry$|bgw$|only$)/.test(k)) o[k] = c[k]; return o; };

// ---------- honor ----------
G.RANKS = {A:['n_6526','n_6527','n_6528','n_6529','n_6530','n_6531','n_6532','n_6533','n_6534','n_6535','n_6536','n_6537','n_6538','n_6539'], H:['n_6540','n_6541','n_6528','n_6542','n_6543','n_6544','n_6545','n_6546','n_6547','n_6548','n_6549','n_6550','n_6551','n_6552']};
G.RANKH = [500,1500,3500,7000,12000,20000,32000,50000,75000,110000,160000,230000,320000,450000];
G.rankOf = c => { let r = 0; while (r < 14 && c.honor >= G.RANKH[r]) r++; return r; };

// ---------- Legacy (account-wide challenges, per-character perks, 16 points at launch) ----------
G.CHALLENGES = [];
for (const k in G.CLASSES) for (const l of [25, 45, 60]) G.CHALLENGES.push({id:`c:${k}:${l}`, g:'Classes', n:`Reach level ${l} as a ${G.CLASSES[k].n}`, f:c => c.cls === k && c.lvl >= l});
for (const p of ['Alchemy','Blacksmithing','Enchanting','Engineering','Leatherworking','Tailoring']) for (const l of [150, 225, 300]) G.CHALLENGES.push({id:`p:${p}:${l}`, g:'Professions', n:`Reach ${l} ${p}`, f:c => c.prof[p] && c.prof[p].s >= l});
for (const r of [3, 7, 10, 13, 14]) G.CHALLENGES.push({id:`h:${r}`, g:'Player vs. Player', n:`Reach Honor rank ${r}`, f:c => G.rankOf(c) >= r});
G.CHALLENGES.push({id:'d1', g:'Dungeons', n:'Clear every dungeon up to level 30', f:c => G.DUNGEONS.filter(d => d.lo < 30 && d.hi <= 33).every(d => c.done[d.n])}, {id:'d2', g:'Dungeons', n:'Clear every dungeon from level 30 to 54', f:c => G.DUNGEONS.filter(d => d.lo >= 28 && d.lo < 52).every(d => c.done[d.n])}, {id:'d3', g:'Dungeons', n:'Clear every level 60 dungeon', f:c => G.DUNGEONS.filter(d => d.hi === 60).every(d => c.done[d.n])});
for (const d of G.RAIDS) G.CHALLENGES.push({id:'r:' + d.n, g:'Raids', n:d.size === 40 ? 'Defeat n_295' : `Defeat every boss in ${d.n}`, f:c => d.bosses.every(b => c.locks[b.n]) });
G.CHALLENGES.push({id:'x', g:'Adventure', n:'Finish a quest in every zone open to your faction', f:c => G.ZONES.filter(z => z.f === 'B' || z.f === c.f).every(z => c.zones[z.n])});
G.acct = null;
G.legacy = c => { const A = G.acct; if (!A) return; for (const h of G.CHALLENGES) if (!A.leg[h.id] && h.f(c)) { A.leg[h.id] = c.t; G.log(c, `Legacy challenge complete: ${h.n}. +1 Legacy Point`, 'ding'); } };
G.legPoints = A => Object.keys(A.leg).length; G.perkSpent = c => Object.values(c.perks).reduce((a, b) => a + b, 0);
G.canPerk = (A, c, p) => p.fx !== undefined && (c.perks[p.n] || 0) < p.max && G.perkSpent(c) < Math.min(16, G.legPoints(A)) && G.PERKS.filter(x => x.tree === p.tree).reduce((a, x) => a + (c.perks[x.n] || 0), 0) >= p.gate && (!p.req || c.perks[p.req]);

// ---------- Trade camp ----------
G.crates = c => { // three offers, refreshed every 4 hours
  const k = Math.floor(c.t / 14400); if (!c.cr || c.cr.k !== k) { let seed = k * 7919 + c.id.charCodeAt(0) * 31 + c.id.charCodeAt(1); const r = n => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n; const top = G.CRATES.filter((x, i) => c.lvl >= x[1] && (i !== 1 || c.lvl >= 15)).length; c.cr = {k, o:[]}; if (top) for (let i = 0; i < 3; i++) { const t = Math.max(0, top - 1 - (i === 2 ? r(2) : 0)); c.cr.o.push({t, a:G.CRATE_ASKS[t][r(G.CRATE_ASKS[t].length)], d:0}); } } return c.cr.o; };
G.fillCrate = (c, i) => { const o = G.crates(c)[i]; if (!o || o.d) return false; const [n, q] = o.a.split('*'); if (!G.take(c, n, +q)) return false; const T = G.CRATES[o.t]; o.d = 1; let f = T[4]; if (R() * 100 < (c.perks['n_5398'] || 0) * 5) f *= 2; c.favor += f; c.rep += Math.round(T[2] * (1 + (c.perks.n_5413 || 0) * .02)); c.gold += T[3]; c.st.crates = (c.st.crates || 0) + 1; if (c.st.crates === 3) { c.rep += 3000; c.favor += 25; G.log(c, "You're Hired! +3,000 reputation, +25 Favor", 'quest'); } return true; };
G.repOf = c => { let r = G.REPS[0]; for (const x of G.REPS) if (c.rep >= x[1]) r = x; return r[0]; };

// ---------- Duels ----------
G.duel = (a, b) => { // two snapshots {n, lvl, rate}; returns a round-by-round tape
  let A = a.rate.ehp, B = b.rate.ehp; const tape = [], pw = x => Math.max(x.rate.dps, x.rate.hps * .35) * 1.9; for (let t = 2; t < 400; t += 2) { B -= pw(a) * 2 * rnd(.4, 1.6) * (1 + (a.lvl - b.lvl) * .03); A -= pw(b) * 2 * rnd(.4, 1.6) * (1 + (b.lvl - a.lvl) * .03); if (A > 0) A = Math.min(a.rate.ehp, A + a.rate.hps * .7); if (B > 0) B = Math.min(b.rate.ehp, B + b.rate.hps * .7); if (t > 90) { A -= t * a.rate.ehp / 9000; B -= t * b.rate.ehp / 9000; } tape.push([Math.max(0, A / a.rate.ehp), Math.max(0, B / b.rate.ehp)]); if (A <= 0 || B <= 0) return {win:A > B, tape}; } return {win:A > B, tape}; };
}
