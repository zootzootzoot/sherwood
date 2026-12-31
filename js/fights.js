// Where fights plug in. G.fights.open(spec) shows one and resolves with its result; G.fights.auto(spec) decides one at once, with no page.
// Both run on combat.js. scene/duel.js replaces open with the full picture where there is one; a game server can replace either with G.fights.use({open, auto}).
//
// spec    {seed, kind:'ambush'|'hunt'|'duel', first:'me'|'foe', place, look, hour, odds, me, foe}  (built by G.road.spec)
// result  {win, how:'win'|'lose'|'fled'|'dropped', hp, res, used:{itemId:n}, secs}
{
const G = globalThis.WI, K = globalThis.Combat || (typeof require === 'function' ? require('./combat.js') : null), {clamp} = G.util;
const NAMES = (globalThis.CombatNames || {ability:{}}).ability, CC = (globalThis.CombatNames || {}).cc || {};
const strong = r => Math.max(r.dps, (r.hps || 0) * .35);
// Gear and level count for half of what they are worth, so that how a fight is played always matters.
const curve = x => clamp(Math.sqrt(x), .8, 1.25);
const plan = f => Loadout.fit(f.rotation, f.cls, f.spec, f.race);
const potionOf = (bag, mana) => Object.keys(bag || {}).find(id => { const o = G.CONS[id]; return o && o.kind === 'potion' && (o.t === 'mp') === !!mana; });
// How well the enemy plays grows with the fights you have won, so nobody meets an expert first. Left to your plan, you never meet anyone better than your own.
const RANK = ['novice', 'easy', 'casual', 'average', 'good'], skill = (won, lvl) => RANK[Math.min(won < 3 ? 0 : won < 8 ? 1 : won < 20 ? 2 : won < 45 ? 3 : 4, lvl < 20 ? 1 : 4)], tame = k => RANK.indexOf(k) > 2 ? 'away' : k;
// live: you hold the controls
const units = (s, live) => {
  const lv = Math.pow(1.05, s.me.lvl - s.foe.lvl), p = curve(strong(s.me.rate) / Math.max(1, strong(s.foe.rate)) * lv), t = curve(s.me.rate.ehp / Math.max(1, s.foe.rate.ehp) * lv), side = (f, power, hp, first) => { const R = plan(f), mine = f === s.me, bag = {...R.bag}; if (mine) for (const k in bag) if (K.A[k].potion && !potionOf(f.bag, k === 'manapot')) bag[k] = 0;
    const max = K.make(f.cls, {rotation:R}).max, foe = s.skill || 'away'; return K.make(f.cls, {n:f.name, level:f.lvl, cd:f.cd, tal:f.tal, shield:f.shield, weapon:f.weapon, power, max:Math.round(max * hp), hp:clamp((f.hp || f.maxHp) / f.maxHp, .3, 1), rotation:R, bag, ambush:first, skill:mine ? 'away' : live ? foe : tame(foe)}); };
  return [side(s.me, Math.sqrt(p), t, s.first === 'me'), side(s.foe, 1 / Math.sqrt(p), 1, s.first === 'foe')];
};
const result = (F, s, x = {}) => { const me = F.a, win = F.over === 'a' && F.how !== 'escaped' || (F.over === 'both' && me.hp >= F.b.hp), fled = F.how === 'escaped' && me.flee, away = F.how === 'escaped' && !me.flee, drank = Object.keys(F.used.a || {}).find(k => K.A[k] && K.A[k].potion), pot = drank && potionOf(s.me.bag, drank === 'manapot'); return {win:win || false, how:win ? 'win' : fled ? 'dropped' : away ? 'fled' : 'lose', hp:Math.max(1, Math.round(Math.max(0, me.hp) / me.max * s.me.maxHp)), res:me.res, cd:K.cooldowns(F,me), used:pot ? {[pot]:1} : {}, secs:F.t, ...x}; };
const auto = s => K && K.CLASS[s.me.cls] ? result(K.run(K.start(...units(s), s.seed)), s) : null;
// Honest odds: the same fight with nobody at the controls, over and over. That takes a while, so a page shows an estimate at once and sharpens it bit by bit.
const seen = new WeakMap(), N = 20, share = m => clamp((m.w + m.g * 3) / (m.n + 3), .04, .96), more = (m, s) => { if (auto({...s, seed:m.n * 7919 + 13}).win) m.w++; m.n++; };
const odds = s => { const m = {w:0, n:0, g:.5}; while (m.n < N) more(m, s); return share(m); };
if (K) { const rough = G.road.odds, later = typeof document !== 'undefined'; G.road.odds = (c, foe) => { if (!c.trip || !foe.eq) return rough(c, foe); const s = G.cur(c), key = [c.id, c.lvl, s.ilvl, c.spec, Math.round((c.hp == null ? 1 : c.hp / s.hp) * 5), potionOf(c.bag), duty(c), JSON.stringify(c.cds), JSON.stringify(c.plan || 0)].join(); let m = seen.get(foe); if (m && m.k === key) return share(m); seen.set(foe, m = {k:key, w:0, n:0, g:rough(c, foe)}); const x = G.road.spec(c, foe), end = later && G.live ? 0 : later ? 4 : N;
  while (m.n < end) more(m, x); if (m.n < N && G.live) { const go = () => { if (seen.get(foe) !== m || m.n >= N) return; if (!G.ui || !G.ui.fighting) more(m, x); setTimeout(go, 60); }; setTimeout(go, 60); } return share(m); }; }
const duty = c => c.duty && c.duty.foe === 'hunt' ? 1 : 0;

// ---------- a plain screen, until the real one is plugged in ----------
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c]);
const open = s => new Promise(done => {
  const F = K.start(...units(s, true), s.seed), me = F.a, foe = F.b, box = document.createElement('div'), nm = k => G.t(NAMES[k] || k), S = G.stage || {}; box.id = 'fight'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Fight');
  me.ctl = 'live'; const side = me.slots.filter(k => k && (!K.A[k].item || me.bag[k])), res = {rage:'rage', energy:'energy'}[me.resName.toLowerCase()] || 'mana';
  box.innerHTML = `<div><div class="nm"><h2><bdi>${esc(s.foe.name)}</bdi></h2><b>Level ${s.foe.lvl} ${G.t(G.CLASSES[s.foe.cls].n)}</b></div><div class="bar foe"><i id="fb"></i></div><p id="fs" role="status" style="min-height:26px;font-weight:700"></p></div><div><div class="nm"><b><bdi>${esc(s.me.name)}</bdi></b><b id="ff"></b></div><div class="bar"><i id="fa"></i></div><div class="bar thin ${res}"><i id="fr"></i></div><div class="btns fill">${side.map(k => `<button type="button" class="btn alt" data-f="${k}">${nm(k)}</button>`).join('')}</div><div class="btns fill"><button type="button" class="btn alt" data-f="flee">Drop bag, run</button><button type="button" class="btn cta" data-f="attack" style="flex:3"><span id="fn"></span></button></div></div>`;
  document.body.append(box); document.documentElement.classList.add('fighting'); if (S.framing) S.framing(0, .12); const $ = id => box.querySelector('#' + id), bar = (id, v) => $(id).style.transform = `scaleX(${clamp(v, 0, 1).toFixed(3)})`; let say = s.first === 'foe' ? 'They have the drop on you.' : 'You have the drop on them.', at = 0, mark = 0, last = performance.now(), acc = 0, over = 0;
  const steer = () => { if (K.isAway(F, me) || me.flee) return; const d = K.dist(me, foe); K.move(F, 'a', 0, foe.stealth ? 0 : me.C.ranged ? (d > 26 ? 1 : d < 5 && me.gcd > F.t ? -1 : 0) : d > 2.4 ? 1 : 0); };
  const press = k => { if (k === 'flee') return K.flee(F, 'a'); K.press(F, 'a', k); };
  box.addEventListener('pointerdown', ev => { const b = ev.target.closest('[data-f]'); if (b) { ev.preventDefault(); press(b.dataset.f); } });
  const key = ev => { if (ev.repeat) return; if (ev.key === ' ' || ev.key === 'Enter') { ev.preventDefault(); press('attack'); } else if (/^[1-9]$/.test(ev.key) && side[ev.key - 1]) press(side[ev.key - 1]); }; addEventListener('keydown', key);
  const line = {windup:x => x.who === 'b' && `${nm(x.ab)} is coming.`, cast:x => x.who === 'b' && `They are casting ${nm(x.ab)}.`, cc:x => `${x.who === 'a' ? 'You are' : 'They are'} ${CC[x.kind].toLowerCase()}.`, trap:x => x.who === 'a' ? 'They walked into your trap.' : 'You walked into a trap.', stealthOut:x => x.who === 'b' && 'There they are.', flee:x => x.who === 'a' ? 'You drop everything and run.' : 'They are running.'};
  const end = () => { removeEventListener('keydown', key); box.remove(); document.documentElement.classList.remove('fighting'); done(result(F, s)); };
  const loop = t => {
    if (!box.isConnected) return; requestAnimationFrame(loop); acc += Math.min(.25, (t - last) / 1000); last = t; while (acc >= K.STEP && !F.over) { acc -= K.STEP; steer(); K.step(F); }
    for (const x of F.log.slice(mark)) { const l = line[x.k] && line[x.k](x); if (l) { say = l; at = F.t; } if (S.duel) S.duel(x); } mark = F.log.length;
    const v = K.view(F, 'a'); bar('fa', v.hp / v.max); bar('fr', v.res / 100); bar('fb', foe.hp / foe.max); $('fn').textContent = v.next ? nm(v.next) : 'Attack'; $('ff').textContent = v.cp ? `${v.cp} combo` : ''; if (F.t - at > 2.5 && at) say = K.isAway(F, me) && F.t > 4 ? 'Fighting by your plan. Tap to take over.' : ''; const q = $('fs'); if (q.textContent !== say) q.textContent = say;
    for (const b of box.querySelectorAll('[data-f]')) { const k = b.dataset.f; if (K.A[k]) b.disabled = !v.can[k]; b.classList.toggle('cta', v.slots.some(x => x && x.id === k && x.lit)); }
    if (F.over && !over) { over = 1; setTimeout(end, 1100); }
  };
  requestAnimationFrame(loop);
});
G.fights = {open, plain:open, units, result, auto, odds, skill, use(o) { return Object.assign(this, o); }};
if (typeof module !== 'undefined') module.exports = G.fights;
}
