// What a character takes into a fight: their plan, their twelve buttons, their items, trinket and pet, in the v2 shape of combat.js.
// The saved plan can be older than the character's spec, race or the rules themselves. fit() makes it legal again and keeps all it can.
(root => {
const K = root.Combat || require('./combat.js'), A = K.A, own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k), id = s => typeof s === 'string' ? s : s && s.do;
const isItem = k => own(A, k) && !!A[k].item, isExtra = k => own(A, k) && !!A[k].trinket && k !== 'warmedallion', wrongPet = (k, pet) => !!A[k].pet && A[k].pet !== pet;
const base = (cls, spec, race) => { const bear = cls === 'druid' && spec === 2; if (cls === 'druid') spec = [0, 1, 1, 2][spec]; const s = [0, 1, 2].includes(spec) ? spec : 0, // the game has two feral druids, cat and bear, and the rules have one
  ok = own(K.RACE, race) && K.RACE[race].c.split(' ').includes(cls); return K.defaults(cls, s, ok ? race : undefined, bear ? 'bear' : undefined); };
const fit = (plan, cls, spec, race) => {
  const d = base(cls, spec, race); if (!plan || typeof plan !== 'object' || plan.cls !== cls || K.check(plan)) return d;
  const p = K.upgrade(plan), mine = K.abilities(cls, d.spec), all = K.options(cls, d.spec, d.race), keep = (l, ok) => (l || []).filter(s => ok.includes(id(s))).map(s => typeof s === 'string' ? s : {...s});
  const loop = keep(p.loop, mine), o = {v:2, cls, spec:d.spec, race:d.race, opener:keep(p.opener, mine), loop:loop.length >= K.LIMIT.loop[0] ? loop : d.loop, react:keep(p.react, all), bag:{}, trinket:all.includes(p.trinket) && isExtra(p.trinket) ? p.trinket : null};
  const changedShape = cls === 'druid' && d.spec === 1 && (p.feral || 'cat') !== d.feral;
  if (d.feral) o.feral = d.feral;
  if (changedShape || p.spec !== d.spec && plan.v === 2) { o.loop = d.loop; o.opener = d.opener; } // another spec plays by its own rotation until you change it
  if (K.CLASS[cls].pet) o.pet = p.pet || d.pet; for (const k in p.bag || {}) if (p.bag[k] && all.includes(k)) o.bag[k] = 1;
  if (cls === 'rogue' && p.poison) o.poison = p.poison;
  const seen = new Set(); o.slots = Array.from({length:K.LIMIT.slots}, (_, i) => { let k = changedShape && i < 8 ? d.slots[i] : (p.slots || [])[i]; if (k && !all.includes(k)) k = d.slots[i]; if (!k || seen.has(k) || !changedShape && (p.slots || []).indexOf(k) > i || isItem(k) && !o.bag[k] || isExtra(k) && k !== o.trinket || wrongPet(k, o.pet)) return null; seen.add(k); return k; });
  return K.check(o) ? d : o;
};
// Puts an ability on a button. Items get packed, and only one potion, one bomb and one extra trinket can come along, so a new one takes the old one's place.
const put = (L, at, k) => {
  const was = L.slots.indexOf(k), off = x => { const i = L.slots.indexOf(x); if (i >= 0) L.slots[i] = null; }; if (was === at) return L; const here = L.slots[at];
  if (isItem(k) && !L.bag[k]) { const B = L.bag, a = A[k]; for (const x of Object.keys(B)) if (!B[x]) delete B[x]; else if (a.potion && A[x].potion || a.bomb && A[x].bomb) { delete B[x]; off(x); } if (Object.keys(B).length >= K.LIMIT.bag.total) { const x = Object.keys(B).find(x => !A[x].potion && !A[x].bomb); delete B[x]; off(x); } B[k] = 1; }
  if (isExtra(k) && L.trinket !== k) { if (L.trinket) off(L.trinket); L.trinket = k; }
  if (was >= 0) L.slots[was] = L.slots[at] === here ? here : null; L.slots[at] = k; return L;
};
const setPet = (L, pet) => { const old = L.pet; L.pet = pet; const has = Object.keys(A).filter(k => A[k].pet === pet), free = has.filter(k => !L.slots.includes(k)); if (old !== pet) L.slots = L.slots.map(k => k && wrongPet(k, pet) ? free.shift() || null : k); return L; };
root.Loadout = {fit, base, put, setPet, wrongPet}; if (typeof module !== 'undefined') module.exports = root.Loadout;
})(typeof globalThis !== 'undefined' ? globalThis : this);
