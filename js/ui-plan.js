// The fighting plan: what one tap of Attack does next, and how you react while nobody is at the controls. Same shape everywhere (combat.js).
{
const G = globalThis.WI, U = G.ui, e = U.e, K = globalThis.Combat, NM = globalThis.CombatNames.ability, A = K.A, L = K.LIMIT;
const nm = k => G.t(NM[k] || k), planOf = c => Loadout.fit(c.plan, c.cls, c.spec, c.race), copy = c => JSON.parse(JSON.stringify(planOf(c))), about = k => Slots.about(k);
const COUNTS = {cp:'Points', resHigh:'Amount', meDots:'How many'}, SCHOOL = ['Fire', 'Frost', 'Shadow', 'Nature', 'Arcane', 'Holy'], asks = i => i && (K.IF[i].u || COUNTS[i]), WHO = {...globalThis.CombatNames.cls, melee:'anyone who fights up close', caster:'casters', healer:'healers', sneaks:'anyone who can hide', phys:'weapon users'};
const cond = (i, x) => { const no = i[0] === '!', o = K.IF[no ? i.slice(1) : i], u = o.u, n = x || 0; return (no ? 'not: ' : '') + G.t(o.t) + (u === 'school' ? ' ' + SCHOOL[n] : u ? ` ${n}${u === '%' ? '%' : u === 's' ? ' sec' : ' yards'}` : COUNTS[i] ? ` ${n}` : ''); }, against = s => s.vs ? ` against ${s.vs.map(v => G.t(WHO[v]).toLowerCase()).join(' or ')}` : '', when = s => (s.if && s.if !== 'always' ? cond(s.if, s.n) + (s.and ? ` and ${cond(s.and, s.m)}` : '') : s.vs ? 'fighting' : '') + against(s);
const norm = s => typeof s === 'string' ? {do:s} : s;
const row = (level, list, s, i, len) => { s = norm(s); const w = when(s); return `<div class="row"><button type="button" class="m" style="text-align:left" data-a="sheet" data-v="step:${list}:${i}"><b>${e(nm(s.do))}${K.unlock(s.do)>level?' · Level '+K.unlock(s.do):''}</b><small>${w ? `${list === 'react' ? 'When' : 'Only if'} ${w}` : about(s.do)}</small></button><button type="button" class="arr" data-a="stepup" data-v="${list}:${i}" aria-label="Move ${e(nm(s.do))} up" ${i ? '' : 'disabled'}>▲</button><button type="button" class="arr" data-a="stepdel" data-v="${list}:${i}" aria-label="Remove ${e(nm(s.do))}" ${list === 'loop' && len <= L.loop[0] ? 'disabled' : ''}>×</button></div>`; };
const part = (level, R, k, t, d, max) => `<h3>${t}</h3><p class="lead">${d}</p><div class="list">${(R[k] || []).map((s, i, l) => row(level, k, s, i, l.length)).join('')}</div>${(R[k] || []).length < max ? U.btn('sheet', `step:${k}:${(R[k] || []).length}`, k === 'react' ? 'Add a reaction' : 'Add a step', 'alt') : ''}`;
const vs = c => { const T = U.f.ptest; if (!T) return ''; if (!T.length) return '<p class="lead">Testing.</p>'; return `<div class="stats">${T.map(([k, w]) => `<div><span>${G.CLASSES[k].n}</span><b class="${w > .55 ? 'good' : w < .4 ? 'bad' : ''}">${Math.round(w * 100)}%</b></div>`).join('')}</div><p class="lead">Wins in 12 fights against the usual build of each class, with equal gear and nobody at the controls.</p>`; };
// What the class does without being told, in the engine's own words. It doubles as a guide to the class.
const knows = (c, R) => { const kit = new Set([...K.learned(R.cls, R.spec, c.lvl), ...K.RACE[R.race].act, 'warmedallion', ...(R.trinket ? [R.trinket] : []), ...Object.keys(R.bag)]), l = [...K.TREE[R.cls], ...K.TREE.any].filter(r => kit.has(r.do) && r.why && !Loadout.wrongPet(r.do, R.pet)), by = {}; for (const r of l) (by[r.do] = by[r.do] || []).push(r);
  return `<details class="plan-knows"><summary>What a ${G.t(G.CLASSES[c.cls].n)} already knows</summary><p class="lead">These run after your own reactions. In a fight you play yourself, they are what makes a button glow.</p><div class="list">${Object.entries(by).map(([k, l]) => `<div class="row"><span class="m"><b>${e(nm(k))}</b>${l.map(r => `<small>${e(G.t(r.why.replace(/\{(\w+)\}/g, (m, k) => nm(k))))}.</small>`).join('')}</span></div>`).join('')}</div></details>`; };
const prio = U.views.rot;
const casterGuide = (c, R, tab) => {
  if (c.cls === 'priest') {
    const advice = tab === 'mobs' ? 'From level 30 your idle plan can turn a second ordinary humanoid against the first.'
      : 'Choose your main target. Mind Control turns another ordinary humanoid or player against that target. A lone opponent walks away. Damage breaks the charm.';
    return '<p class="lead">' + advice + (tab !== 'mobs' && !R.slots.includes('mindcontrol') ? ' Assign Mind Control to a button to cast it yourself.' : '') + '</p>';
  }
  if (c.cls === 'shaman') return '<p class="lead">' + (tab === 'mobs'
    ? 'Clinging Earth slows attacks in packs. Burning Totem keeps firing when the first creature falls. Restoration can learn Totem of Mana Tides for low mana.'
    : 'Stay near your totems. Clinging Earth and Quaking replace each other. Burning Totem fires at nearby foes and spares those held by breakable control.') + '</p>';
  if (c.cls === 'mage') return '<p class="lead">' + [
    'Build up to four charges with Arcane Surge. Arcane Fury or Arcane Darts spends them for 12% extra damage each.',
    'Singe builds up to five stacks of fire vulnerability. Critical hits leave burning embers.',
    'Save Icicle Spear for a frozen enemy. A new freeze restores the spear.'
  ][c.spec] + (tab === 'mobs' ? ' Idle abilities and their bonuses unlock as you level and learn talents.' : '') + '</p>';
  return '';
};
const companionPicker = (c, R) => {
  if (c.cls === 'druid') {
    const forms = ['Start in ' + nm('owlform') + ' in real time. Learn it and enable it in Creatures for idle armor and spell damage.',
      'Start in Cat form with Energy. Build combo points for a finishing move. Idle hunts use Cat from level 20.',
      'Start in Bear form with Rage. Take less damage and strike several enemies with ' + nm('swipe') + '. Idle hunts use Bear from level 10.',
      'Start as a caster. Use ' + nm('slowbloom') + ' for healing over time and ' + nm('newgrowth') + ' for an immediate heal followed by more healing.'];
    return `<p class="lead">${e(forms[c.spec])} In real time a heal brings you back to caster form. Shifting spends Mana and breaks roots.</p>`;
  }
  if (c.cls === 'hunter') {
    const info = {wolf:'Distracts a second creature.', cat:'Deals 25% more pet damage. Leaves other creatures to you.', bear:'Takes 8% off incoming physical damage and distracts creatures more often. Deals 25% less pet damage.'};
    const rows = L.beasts.map(k => {
      const ready = G.canTame(c, k), active = R.pet === k, action = active ? 'Selected' : !ready ? 'Locked' : k === 'wolf' || c.tamed?.[k] ? 'Call' : 'Tame';
      const left = G.trailNeed[k] - (c.beastTrails?.count || 0);
      const trail = ready ? '' : left <= 0 || c.beastTrails?.[k] ? ' Trail complete. Tame at level 10.' : ` Defeat a wild ${k} or ${left} more ${left === 1 ? 'beast' : 'beasts'}.`;
      return `<div class="row"><span class="m"><b>${k[0].toUpperCase() + k.slice(1)}</b><small>${info[k]}${trail}</small></span>${U.btn('companion', k, action, 'alt', active || !ready)}</div>`;
    });
    return `<h3>Stable</h3><p class="lead">${G.talRank(c, 'n_5104') ? G.t('n_5104') + ' dismisses your pet for 15% more damage.' : 'The wolf joins real-time fights immediately. At level 10 pets join idle hunts and you can tame other beasts.'} Trail progress comes from defeating beasts in either mode.</p><div class="list">${rows.join('')}</div>`;
  }
  if (c.cls !== 'warlock') return '';
  const roles = {spellhound:'Interrupts spells and stops a leader’s crushing blow in idle hunts.', succubus:'Hits hard and charms a second humanoid during idle hunts.', voidguard:'Distracts creatures. In real time you can trade it for a shield.', imp:'Deals Fire damage that bypasses armor.'};
  const gift = {spellhound:'2% Mana every five seconds', succubus:'15% more Shadow damage', voidguard:'1% Health per second', imp:'15% more Fire damage'};
  const s = G.cur(c);
  return `<h3>Demon</h3>${U.chips('companion', R.pet, L.pets.map(k => [k, G.t(CombatNames.pet[k])]))}<p class="lead">${roles[R.pet]} ${s.offered ? G.t('n_4971') + ' gives ' + gift[R.pet] + ' in idle hunts.' + (s.petKind ? ' Your pact keeps the demon with you.' : ' Turn it off in Creatures to keep your demon.') : 'Demons fight from level 4 in idle hunts and immediately in real time.'}</p>`;
};
const martialGuide = (c, R) => {
  if (R.cls === 'warrior' || R.cls === 'paladin') {
    const advice = R.cls === 'warrior' ? [
      'Use Gash to keep a bleed active. Grievous Strike halves enemy healing. Changing stance keeps up to 25 Rage before training.',
      'Wild Swings grants 5 Rage on each of your next four hits. Critical hits can speed up your next three swings.',
      'Raise Shield to block more attacks. After a block, answer with Payback.'
    ] : [
      'Blessed Favor guarantees a critical heal. Sacred Jolt can save you while you are hurt.',
      'Sacred Shield deals Holy damage on a block. Swift Verdict keeps your sigil active.',
      'Use Verdict to spend a sigil for bonus damage. Reapply the sigil before your next Verdict.'
    ];
    const gear = R.spec === (R.cls === 'warrior' ? 2 : 1) && !G.training(c).shield ? ' Equip a shield to unlock shield skills.' : '';
    return `<p class="lead">${advice[R.spec]}${gear}</p>`;
  }
  if (R.cls !== 'rogue') return '';
  const choice = R.poison || 'quick', effects = {
    quick:'Deals Nature damage immediately.',
    deadly:'Deals Nature damage over 8 seconds. Stacks up to 5 times.',
    wound:'Deals light damage and halves healing for 8 seconds.',
    hobbling:'Slows movement by half for 8 seconds. In idle combat, slows enemy attacks instead.'
  };
  return `<h3>Weapon poison</h3>${U.chips('poison', choice, L.poisons.map(k => [k, nm(k + 'poison').replace(/ Poison$/, '')]))}<p class="lead">${effects[choice]} Shiv applies it on hit. Both weapons use this poison. Idle hunts require Weapon poison from level 20.</p>`;
};
const currentPlan = (c,R) => {
  const p=K.trainedPlan(R,c.lvl), names=steps=>steps.map(s=>e(nm(s.do))).join(' → ');
  const later=K.abilities(R.cls,R.spec).filter(k=>K.unlock(k)>c.lvl && !Loadout.wrongPet(k,R.pet));
  const next=Math.min(...later.map(K.unlock));
  const advice = R.cls==='hunter' ? 'Hunters switch between shots and close attacks as enemies approach.' :
    R.cls==='mage' && R.spec===1 ? 'Fire mages favor quick spells at close range or against groups.' :
    (R.cls==='priest' && R.spec<2 || R.cls==='druid' && R.spec===2) ? 'When hurt, healers try a ready protective spell first.' : '';
  return `<h3>Attack at level ${c.lvl}</h3><div class="list"><div class="row"><span class="m">
    ${p.opener.length?`<small>Opening moves</small><b>${names(p.opener)}</b>`:''}
    <small>Repeating moves</small><b>${names(p.loop)}</b>
    ${advice && K.make(R.cls,{rotation:R,level:c.lvl}).suggested ? `<small>Solo Attack adapts. ${advice} Edit the rotation to set your own priorities.</small>` : ''}
    ${later.length?`<small>Level ${next} · ${later.filter(k=>K.unlock(k)===next).map(k=>e(nm(k))).join(', ')}</small>`:''}
    </span></div></div>`;
};
U.views.rot = c => { const R = planOf(c), t = U.f.rt || 'players'; return `<h2>How you fight</h2>${U.chips('set', 'rt:' + t, [['rt:players', 'Battle plan'], ['rt:mobs', 'Idle hunts']])}${casterGuide(c, R, t)}${martialGuide(c, R)}${companionPicker(c, R)}` + (t === 'mobs' ? prio(c) : `${currentPlan(c,R)}<p class="lead">Attack uses the next ready move. Saved steps join the rotation as you learn them. Away battles follow the same plan.</p>
  ${part(c.lvl, R, 'opener', 'To begin', 'Once, at the start.', L.opener)}${part(c.lvl, R, 'loop', 'Then, over and over', 'Attack skips unusable moves. It waits up to 0.4 seconds for cooldowns, mana or energy.', L.loop[1])}<h3>Your buttons and items</h3><p class="lead">Twelve abilities around Attack, for the moments a rotation can't decide for you. The potion, bomb and trinket you put there are what you bring.</p><div class="plan-kit">${K.trainedPlan(R,c.lvl).slots.map(k => k ? `<i style="--tint:${Slots.tint(k)}" title="${e(nm(k))}">${Slots.svg(k)}</i>` : '<i></i>').join('')}</div>${G.fights.choose ? `<div class="btns">${U.btn('slots', '', 'Choose buttons', 'alt')}</div>` : ''}
  ${part(c.lvl, R, 'react', 'Your own reactions', 'Checked first while you are away. When you play, the matching button lights up instead.', L.react)}${knows(c, R)}
  <div class="btns">${U.btn('ptest', '', 'Test this plan')}${c.plan ? U.btn('pdef', '', 'Back to the usual plan', 'alt') : ''}</div>${vs(c)}`); };
const cut = v => { const i = v.indexOf(':'); return [v.slice(0, i), +v.slice(i + 1)]; };
const save = R => { const m = K.check(R); if (m) throw Error('That plan would not work: ' + m + '.'); delete U.f.ptest; return U.order('plan', {rotation:R}); };
const ORDER = 'break stop hold save heal clean boost form move item hurt'.split(' '), allowed = (c, k) => { const R = planOf(c), l = k === 'react' ? K.options(R.cls, R.spec, R.race).filter(a => !Loadout.wrongPet(a, R.pet) && (!A[a].item || R.bag[a]) && (!A[a].trinket || a === 'warmedallion' || a === R.trinket)) : K.abilities(R.cls, R.spec).filter(a => !Loadout.wrongPet(a, R.pet)); return k === 'react' ? l.sort((a, b) => ORDER.indexOf(Slots.use(a)) - ORDER.indexOf(Slots.use(b))) : l; };
U.sheets.step = (c, v) => { const [k, i] = cut(v), R = planOf(c), now = norm((R[k] || [])[i] || {}), s = U.f.st && U.f.st.v === v ? U.f.st : (U.f.st = {v, do:now.do || '', if:now.if || (k === 'react' ? 'meLow' : ''), n:now.n ?? 40, and:now.and, m:now.m, vs:now.vs ? now.vs[0] : '', more:now.vs && now.vs.length > 1 ? now.vs : null}), no = (s.if || '')[0] === '!', q0 = no ? s.if.slice(1) : s.if, u = asks(q0);
  return U.head(now.do ? nm(now.do) : k === 'react' ? 'New reaction' : 'New step') + `<label>${k === 'react' ? 'When' : 'Only if'}<select id="stif" data-c="stif">${k === 'react' ? '' : '<option value="">always, when it is ready</option>'}${Object.entries(K.IF).filter(([q]) => q !== 'always').map(([q, x]) => `<option value="${q}" ${q0 === q ? 'selected' : ''}>${e(G.t(x.t))}</option>`).join('')}</select></label>${u === 'school' ? `<label>School<select id="stn" data-c="stn">${SCHOOL.map((x, i) => `<option value="${i}" ${+s.n === i ? 'selected' : ''}>${x}</option>`).join('')}</select></label>` : u ? `<label>${u === '%' ? 'Percent' : u === 's' ? 'Seconds' : u === 'yd' ? 'Yards' : u}<input type="number" id="stn" data-c="stn" min="0" max="100" inputmode="decimal" value="${e(s.n)}"></label>` : ''}
  <label>Against<select id="stvs" data-c="stvs"><option value="">anyone</option>${Object.entries(WHO).map(([q, x]) => `<option value="${q}" ${s.vs === q ? 'selected' : ''}>${e(G.t(x))}</option>`).join('')}</select></label>
  <h3>Use</h3><div class="list">${allowed(c, k).map(a => `<button type="button" class="row ${s.do === a ? 'on' : ''}" data-a="stpick" data-v="${a}" aria-pressed="${s.do === a}"><span class="m"><b>${e(nm(a))}</b><small>${K.unlock(a)>c.lvl?'Level '+K.unlock(a)+' · ':''}${about(a)}</small></span></button>`).join('')}</div>${U.btn('stsave', v, 'Save', 'cta', !s.do)}`; };
Object.assign(U.acts, {
  companion:(v, c) => save(Loadout.setPet(copy(c), v)),
  stif:v => { if (!U.f.st) return; U.f.st.if = v; U.f.st.n = v && K.IF[v].u === 'school' ? 0 : ({cp:3, meDots:2, cd:5}[v] || (v && K.IF[v].u === 's' ? 2 : v && K.IF[v].u === 'yd' ? 10 : 40)); U.f.stn = undefined; }, stvs:v => { if (U.f.st) { U.f.st.vs = v; U.f.st.more = null; } }, stn:v => { if (!U.f.st) return; U.f.st.n = Math.max(0, Math.min(100, +v || 0)); }, stpick:v => { if (U.f.st) U.f.st.do = v; },
  stsave:(v, c) => { const [k, i] = cut(v), R = copy(c), s = U.f.st; if (!s) return; const x = {do:s.do}; if (s.if) { x.if = s.if; x.n = asks(s.if.replace('!', '')) ? +(U.f.stn ?? s.n) || 0 : 0; if (s.and) { x.and = s.and; x.m = s.m; } } if (s.more || s.vs) x.vs = s.more || [s.vs]; const old = norm((R[k] || [])[i] || {}); if (old.wait && old.do===x.do) x.wait = true; (R[k] = R[k] || [])[i] = x; return save(R).then(() => { delete U.f.st; delete U.f.stn; U.close(); }); },
  stepup:(v, c) => { const [k, i] = cut(v), R = copy(c); [R[k][i - 1], R[k][i]] = [R[k][i], R[k][i - 1]]; return save(R); }, stepdel:(v, c) => { const [k, i] = cut(v), R = copy(c); R[k].splice(i, 1); return save(R); },
  poison:(v, c) => save({...copy(c), poison:v}),
  pdef:() => U.order('plan', {rotation:null}).then(() => { delete U.f.ptest; }),
  slots:(v, c) => { G.fights.choose(c); },
  ptest:async (v, c) => { const R = planOf(c), T = U.f.ptest = []; for (const k in K.CLASS) { let w = 0; for (let i = 0; i < 12; i++) { if (K.run(K.start(K.make(c.cls, {rotation:R, level:c.lvl, ...G.training(c)}), K.make(k, {level:c.lvl}), i * 97 + 5)).over === 'a') w++; if (i % 3 === 2) await new Promise(r => setTimeout(r)); } if (U.f.ptest !== T) return; T.push([k, w / 12]); if (U.tab === 'rot' || U.paint) U.paint(1); } },
});
}
