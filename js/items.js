// Items: ids are strings, so any item can be stacked, traded and saved as text.
//   "Edge of Obsession"            named item, material or consumable
//   "g/ch/c/34/2/2"                random green: slot / armor letter / item level / suffix index / quality
{
const G = globalThis.WI;
const SLOTN = {he:'Head',ne:'Neck',sh:'Shoulder',ba:'Back',ch:'Chest',wr:'Wrist',ha:'Hands',wa:'Waist',le:'Legs',fe:'Feet',fi:'Finger',tr:'Trinket',of:'Held in off-hand',sd:'Shield',ra:'Bow',gu:'Gun',wa2:'Wand',
  d:'Dagger',s:'One-hand sword',a:'One-hand axe',m:'One-hand mace',S:'Two-hand sword',A:'Two-hand axe',M:'Two-hand mace',P:'Polearm',T:'Staff'};
G.SLOTN = SLOTN;
const WTYPE = {d:'dagger',s:'sword',a:'axe',m:'mace',S:'sword2',A:'axe2',M:'mace2',P:'polearm',T:'staff'};
const SPEED = {d:1.7,s:2.5,a:2.5,m:2.6,S:3.4,A:3.5,M:3.6,P:3.3,T:3.2,ra:2.7,gu:2.8,wa2:1.6};
// equipment positions
G.POS = ['he','ne','sh','ba','ch','wr','ha','wa','le','fe','fi1','fi2','tr1','tr2','mh','oh','rg'];
G.POSN = {fi1:'Ring 1',fi2:'Ring 2',tr1:'Trinket 1',tr2:'Trinket 2',mh:'Main hand',oh:'Off hand',rg:'Ranged',he:'Head',ne:'Neck',sh:'Shoulder',ba:'Back',ch:'Chest',wr:'Wrist',ha:'Hands',wa:'Waist',le:'Legs',fe:'Feet'};
const BUD = {he:1,ch:1,le:1,sh:.75,ha:.75,wa:.75,fe:.75,wr:.56,ne:.56,ba:.56,fi:.56,of:.56,sd:.56,tr:.7,ra:.32,gu:.32,wa2:.32,d:.42,s:.42,a:.42,m:.42,S:1,A:1,M:1,P:1,T:1};
const ARM = {c:1.45,l:2.9,m:6.2,p:10.6}, ARMN = {c:'Cloth',l:'Leather',m:'Mail',p:'Plate'};
const ARMS = {he:.82,ch:1,le:.88,sh:.75,ha:.63,wa:.56,fe:.69,wr:.44};
const QM = [.3,.38,.46,.56,.68,.8];
const LETTER = {S:['str',1],A:['agi',1],T:['sta',1],I:['int',1],P:['spi',1],W:['sp',1.15],H:['heal',2.2],K:['ap',2],D:['def',.66],R:['mp5',.4],C:['crit',.075],X:['hit',.09]};
const SUFFIX = [['of the Bear','ST'],['of the Monkey','AT'],['of the Eagle','IT'],['of the Owl','IP'],['of the Tiger','SA'],['of the Falcon','AI'],['of the Whale','TP'],['of the Gorilla','SI'],['of the Wolf','AP'],['of the Sorcerer','TIW']];
G.SUFFIX = SUFFIX;
const PREFIX = {c:["Disciple's",'Willow','Shimmering',"Sage's",'Regal','Arcane'],l:['Bandit',"Wrangler's",'Dervish',"Ranger's","Swashbuckler's","Adventurer's"],m:['Infantry',"Soldier's",'Battleforge','Brigandine','Glyphed',"Champion's"],p:['Infantry',"Soldier's",'Battleforge','Symbolic',"Overlord's",'Emerald']};
const NOUN = {c:{he:'Circlet',ch:'Robe',le:'Pants',sh:'Mantle',ha:'Gloves',wa:'Sash',fe:'Slippers',wr:'Bracers'},l:{he:'Cap',ch:'Tunic',le:'Breeches',sh:'Shoulders',ha:'Gloves',wa:'Belt',fe:'Boots',wr:'Bracers'},m:{he:'Coif',ch:'Hauberk',le:'Leggings',sh:'Pauldrons',ha:'Gauntlets',wa:'Girdle',fe:'Sabatons',wr:'Bracers'},p:{he:'Helm',ch:'Breastplate',le:'Legplates',sh:'Pauldrons',ha:'Gauntlets',wa:'Waistguard',fe:'Sabatons',wr:'Vambraces'}};
const WNOUN = {d:['Dirk','Jagged Dagger','Kris','Stiletto','Assassin Blade','Demon Blade'],s:['Cutlass','Longsword','Scimitar','Ridge Blade','Broadsword','Runed Blade'],a:['Hatchet','Battle Axe','Raider Axe','Hacker','War Axe','Decapitator'],m:['Cudgel','Flanged Mace','Hammer','Morning Star','Truncheon','Warmonger Mace'],S:['Claymore','Greatsword','Zweihander','Battle Blade','Highlander Blade','Executioner Sword'],A:['Wood Cleaver','Bearded Axe','Splitting Axe','Headsplitter','Giant Axe','Slayer Axe'],M:['Maul','Spiked Club','War Maul','Demolisher','Giant Club','Doom Hammer'],P:['Spear','Halberd','Partisan','War Pike','Glaive','Ornate Spear'],T:['Short Staff','Quarter Staff','Gnarled Staff','Sage Staff','Ritual Staff','Spiritmaster Staff'],ra:['Short Bow','Hunting Bow','Recurve Bow','Long Bow','Siege Bow','Warden Bow'],gu:['Musket','Blunderbuss','Hunting Rifle','Long Rifle','Heavy Rifle','Marksman Rifle'],wa2:['Fire Wand','Torch Wand','Burning Wand','Gloom Wand','Dusk Wand','Nether Wand'],ne:['Pendant','Amulet','Choker','Medallion','Talisman','Necklace'],fi:['Band','Loop','Ring','Signet','Hoop','Circle'],ba:['Cape','Cloak','Drape','Cloak','Mantle Cloak','Shroud'],of:['Orb','Tome','Sphere','Globe','Star','Focus'],sd:['Buckler','Round Shield','Kite Shield','Wall Shield','Crested Shield','Tower Shield']};
const round = (k, v) => k === 'crit' || k === 'hit' ? Math.round(v * 10) / 10 : Math.max(1, Math.round(v));
const cache = {};
function make(id, n, slot, prof, il, q, extra) {
  let arm = '', st = prof;
  if (ARMS[slot]) { arm = prof[0]; st = prof.slice(1); }
  const it = {id, n, slot, il, q, arm, st:{}, req:Math.max(1, Math.min(60, il <= 5 ? 1 : il - (q >= 3 ? 5 : 5))), ...extra};
  const budget = Math.max(1, il * QM[q] * BUD[slot] - (slot in SPEED ? 0 : .5));
  const L = [...st], tot = L.reduce((a, _, i) => a + (i ? 1 : 1.35), 0);
  L.forEach((c, i) => { const [k, m] = LETTER[c]; it.st[k] = round(k, budget * (i ? 1 : 1.35) / tot * 1.12 * m); });
  if (SPEED[slot]) {
    const two = 'SAMPT'.includes(slot), rg = slot === 'ra' || slot === 'gu', wand = slot === 'wa2';
    it.dps = Math.round((2 + il * (.48 + .035 * q)) * (two ? 1.3 : rg ? .85 : wand ? 1.3 : 1) * 10) / 10;
    it.spd = SPEED[slot]; it.min = Math.round(it.dps * it.spd * .72); it.max = Math.round(it.dps * it.spd * 1.28);
    if (rg) it.wt = slot === 'ra' ? 'bow' : 'gun'; else if (wand) it.wt = 'wand'; else { it.wt = WTYPE[slot]; it.two = two; it.mel = 1; }
  }
  if (arm) it.st.armor = Math.round((8 + il * ARM[arm]) * ARMS[slot] * (1 + q * .04));
  if (slot === 'sd') { it.st.armor = Math.round(30 + il * 32); it.bv = Math.round(3 + il * .65); }
  if (slot === 'ba') it.st.armor = Math.round(5 + il * .65);
  it.kind = arm ? ARMN[arm] + ' ' + SLOTN[slot].toLowerCase() : SLOTN[slot];
  it.v = Math.round(BUD[slot] * (il ** 2.05) * [.6, 1, 2.2, 3.6, 6, 10][q] + 4);
  return it;
}
// A real Forever item. Where Forever still hides the stats, generated ones stand in.
function realItem(id, r, l) {
  const base = make(id, id, r.s, (r.a || '') + (r.est ? r.a ? r.est.slice(1) : r.est : 'T'), r.il, r.q, {bop:!!r.bop && !(l && l.boe), src:l && l.src, fx:r.fx});
  base.req = Math.min(60, r.req);
  if (r.est) { base.est = 1; if (r.st.armor) base.st.armor = r.st.armor; if (r.dps && base.dps) { const f = r.dps / base.dps; base.dps = r.dps; base.min = Math.round(base.min * f); base.max = Math.round(base.max * f); } return base; }
  base.st = {...r.st};
  if (r.w) { const [a, b, spd] = r.w; Object.assign(base, {min:a, max:b, spd, dps:Math.round((a + b) / 2 / spd * 10) / 10}); }
  return base;
}
G.item = id => {
  if (cache[id]) return cache[id];
  let it;
  if (id.startsWith('g/')) {
    const [, slot, a, il, sx, q] = id.split('/'), i = Math.min(5, Math.floor(+il / 11)), [sn, sl] = SUFFIX[+sx] || SUFFIX[0];
    if (!SLOTN[slot] || !(+il >= 1 && +il <= 80) || !(+q >= 0 && +q <= 4) || (ARMS[slot] && !ARM[a])) return null;
    const base = ARMS[slot] ? PREFIX[a][i] + ' ' + NOUN[a][slot] : WNOUN[slot][i];
    it = make(id, base + ' ' + sn, slot, (ARMS[slot] ? a : '') + sl, +il, +q);
  } else if (G.TROPHIES?.[id]) it = realItem(id, G.TROPHIES[id]);
  else if (G.REAL[id]) it = realItem(id, G.REAL[id], G.LOOT[id]);
  else if (G.LOOT[id]) { const l = G.LOOT[id]; it = make(id, l.n, l.slot, l.prof, l.il, l.q, {bop:!l.boe, src:l.src, old:!l.boe}); }
  else if (G.CONS[id]) { const c = G.CONS[id]; it = {id, n:id, q:1, cons:c, v:c.v, kind:{food:'Food',potion:'Potion',elixir:'Elixir',flask:'Flask',bandage:'Bandage',camp:'Camp feature',ench:'Enchant scroll',bag:'Bag',fire:'Campfire kit'}[c.kind]}; }
  else if (G.MATS[id]) { const m = G.MATS[id]; it = {id, n:id, q:m.v >= 5000 ? 3 : m.g === 'gem' || m.v >= 2000 ? 2 : 1, mat:1, v:m.v, buy:m.buy, kind:{ore:'Ore',stone:'Stone',bar:'Metal bar',gem:'Gem',herb:'Herb',leather:'Leather',cloth:'Cloth',dust:'Enchanting material',fish:'Raw fish',meat:'Raw meat',vendor:'Trade supply',part:'Engineering part'}[m.g], g:m.g}; }
  else return null;
  return cache[id] = it;
};
G.isGear = it => !!(it && it.slot);
// Can this class wear it (ignoring level)?
G.usable = (cls, lvl, it) => {
  const C = G.CLASSES[cls];
  if (it.arm) { let best = C.armor; if (lvl < 40) best = best === 'plate' ? 'mail' : best === 'mail' && (cls === 'hunter' || cls === 'shaman') ? 'leather' : best; return 'clmp'.indexOf(it.arm) <= ['cloth','leather','mail','plate'].indexOf(best); }
  if (it.slot === 'sd') return !!C.shield;
  if (it.mel) return C.wpn.split(' ').includes(it.wt);
  if (it.wt) return C.rng.split(' ').includes(it.wt);
  return true;
};
// A random green, blue or purple. If cls is given it is something that class would want (quest reward).
const pick = a => a[Math.floor(Math.random() * a.length)];
G.randomGear = (il, q, cls, w, lvl) => {
  for (let i = 0; i < 40; i++) {
    const slot = pick(['he','ch','le','sh','ha','wa','fe','wr','ba','fi','ne','d','s','a','m','S','A','M','P','T','ra','gu','wa2','of','sd']);
    if ((slot === 'he' || slot === 'ne') && il < 22) continue;
    if (slot === 'sh' && il < 15) continue;
    if (slot === 'fi' && il < 12) continue;
    let a = pick(il < 42 ? 'clm' : 'clmp');
    let sx = Math.floor(Math.random() * SUFFIX.length);
    if (cls) {
      const best = [...'pmlc'].find(x => G.usable(cls, lvl, {arm:x})); a = best;
      if (w) { const sc = SUFFIX.map(([, l], j) => [[...l].reduce((t, c) => t + (w[LETTER[c][0]] || 0) * LETTER[c][1], 0) / l.length * (.85 + Math.random() * .3), j]).sort((x, y) => y[0] - x[0]); sx = sc[0][1]; }
    }
    const id = `g/${slot}/${ARMS[slot] ? a : '-'}/${il}/${sx}/${q}`;
    if (!cls || G.usable(cls, lvl, G.item(id))) return id;
  }
  return `g/ba/-/${il}/0/${q}`;
};
// Disenchanting result
G.disenchant = it => {
  const L = it.il, r = Math.random(), n = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const dust = L < 25 ? 'Strange Dust' : L < 35 ? 'Soul Dust' : L < 45 ? 'Vision Dust' : L < 55 ? 'Dream Dust' : 'Illusion Dust';
  const ess = L < 15 ? 'Lesser Magic Essence' : L < 25 ? 'Greater Magic Essence' : L < 35 ? 'Greater Astral Essence' : L < 45 ? 'Greater Mystic Essence' : L < 55 ? 'Greater Nether Essence' : 'Greater Eternal Essence';
  const shard = L < 30 ? 'Small Glimmering Shard' : L < 50 ? 'Small Radiant Shard' : 'Large Brilliant Shard';
  if (it.q >= 4) return ['Nexus Crystal', 1];
  if (it.q === 3) return [shard, 1];
  const wpn = !!it.dps; return r < .05 ? [shard, 1] : (r < .25) !== wpn ? [ess, n(1, 2)] : [dust, n(1, 4)];
};
}
