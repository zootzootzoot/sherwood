// Start-up, the clock, saving, offline progress and character creation.
{
const G = globalThis.WI, N = G.net, U = G.ui, e = U.e, $ = id => document.getElementById(id), KEY = 'sherwood.save.2', CAP = 12 * 3600, X = G.road;
let skew = 0; const now = () => Date.now() / 1000 + skew; // skew: hours skipped with the preview button
let dev = ''; try { dev = localStorage.getItem('sherwood.dev') || ''; if (!dev) localStorage.setItem('sherwood.dev', dev = Math.random().toString(36).slice(2, 10)); } catch (x) { dev = Math.random().toString(36).slice(2, 10); }
let claim = 0, last = 0, busy = 0, again = 0, paused = 0, synced = 0, lastPub = 0, pubKey = '';
// A local gathering leg can have a pending creature cue. Keep its clock
// across reloads just as the server does, without saving live fight objects.
const saveCharacter = c => {
  const saved = G.clean(c);
  if (c.trip?.phase === 'work' && (c.ph?.k === 'gather' || c.ph?.k === 'scout')) saved.ph = c.ph;
  return saved;
};
const pack = () => ({v:2, savedAt:Date.now(), dev, claim, cur:G.acct.cur, leg:G.acct.leg, slots:G.acct.slots || 0, war:G.war, skew, chars:G.acct.chars.map(saveCharacter)});
const local = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (x) { return null; } };
const good = o => o && o.v === 2 && Array.isArray(o.chars) && o.chars.every(c => c && G.CLASSES[c.cls] && G.RACES[c.race] && c.eq && c.bag && c.tal);
const adopt = o => { G.acct = {v:2, cur:o.cur, leg:o.leg || {}, slots:o.slots || 0, chars:o.chars}; skew = +o.skew || 0; if (o.war) Object.assign(G.war, o.war); o.chars.forEach(G.restoreKit); for (const c of o.chars) if (c.at == null || !c.life) { X.first(c); G.setAct(c, null); } if (!U.c && o.chars[0]) G.acct.cur = o.chars[0].id;
  // A local reload has no live fight owner. Resume the current pack under orders.
  for (const c of o.chars) if (c.trip?.party && c.trip.pull) X.dropPull(c);
};

// Saves go to this browser at once and to the account at most once a minute. `claim` marks the device that last took over play.
const cloud = async () => { if (!N.db || !synced || paused || !G.acct) return; if (busy) { again = 1; return; } busy = 1; try { const s = await N.loadSave(); if (s && s.dev !== dev && s.claim > claim) { hold(s); return; } const o = pack(); await N.save({s:JSON.stringify(o), savedAt:o.savedAt, dev, claim}); last = Date.now(); } catch (x) { console.warn('save', x); } finally { busy = 0; if (again) { again = 0; cloud(); } } };
U.save = hard => { if (paused || !G.acct || !G.acct.chars.length) return; try { localStorage.setItem(KEY, JSON.stringify(pack())); } catch (x) {} if (hard || Date.now() - last > 6e4) return cloud(); };
const hold = s => { paused = 1; U.held = s; U.show('held'); };
U.sheets.held = () => `<h2>You are playing on another device</h2><p>This one has stopped so your progress isn't overwritten.</p>${U.btn('takeover', '', 'Play here instead')}`;
U.acts.takeover = async () => { const s = await N.loadSave(); const o = JSON.parse(s.s); if (good(o)) adopt(o); claim = Date.now(); paused = 0; U.close(); catchUp(); return cloud(); };

// ---------- time ----------
const step = (c, sec) => { while (sec > 0) { const d = Math.min(600, sec); G.advance(c, d); sec -= d; } };
const chores = c => { X.warTick(c.t); if (!X.parked(c)) return; X.resume(c); }; // things that go on by themselves
const catchUp = () => {
  const c = U.c; if (!c) return; const gap = now() - c.t - (c.carry || 0); if (gap < 2) return; G.live = 0;
  const was = {lvl:c.lvl, xp:c.xp, act:c.act, kills:c.st.kills, q:c.st.quests, d:c.st.deaths, du:c.st.dung, trips:c.st.trips || 0, banked:c.st.banked || 0, pk:c.st.pk || 0, prof:Object.fromEntries(Object.entries(c.prof).map(([k, v]) => [k, v.s]))};
  if (c.trip && c.trip.phase === 'fight' && !U.fighting) c.trip.pull ? X.dropPull(c) : X.settle(c, X.auto(c));
  if (c.act) { step(c, Math.min(gap, CAP)); if (gap > CAP) { X.away(c); G.advance(c, gap - CAP); } } else G.advance(c, gap);
  chores(c); G.live = 1; told = c.last ? c.last.t : 0; if (gap > 120) { U.away = {gap, was}; U.show('away'); } U.save(1);
};
U.sheets.away = c => { const {gap, was:w} = U.away, pr = Object.keys(w.prof || {}).filter(p => c.prof[p] && c.prof[p].s > w.prof[p]), trips = (c.st.trips || 0) - (w.trips || 0), T = [[(c.st.kills - w.kills), 'kills'], [c.st.quests - w.q, 'quests done'], [c.st.dung - w.du, 'dungeons cleared'], [(c.st.pk || 0) - (w.pk || 0), 'players beaten'], [c.st.deaths - w.d, 'deaths']].filter(x => x[0] > 0), L = c.last, died = L && L.how === 'death' && c.t - L.t < gap, h = c.trip && X.haul(c);
  return U.head(`Away ${U.dur(gap)}`, w.act ? gap > CAP ? 'After twelve hours your character came home and stopped' : trips ? `${trips} trip${trips > 1 ? 's' : ''} home safe` : c.trip ? 'Still out on the road' : '' : 'Your character rested at the inn') + `<div class="big">${c.lvl > w.lvl ? `<div><b>${w.lvl} to ${c.lvl}</b>level</div>` : ''}${w.banked != null && c.st.banked > w.banked ? `<div><b>${U.money(c.st.banked - w.banked)}</b>banked</div>` : ''}${h ? `<div><b>${U.money(h.worth)}</b>on you now</div>` : ''}${T.map(([v, l]) => `<div><b>${U.n(v)}</b>${l}</div>`).join('')}</div>${died ? `<p class="note"><b class="bad">${L.one ? 'Your one life ended.' : 'You died.'}</b> ${L.foe ? U.nm(L.by) : e(L.by)} killed you at ${e(U.at(L.at).n)}.</p>` : ''}${pr.length ? `<p>${pr.map(p => `${p} ${w.prof[p]} to <b>${c.prof[p].s}</b>`).join(', ')}</p>` : ''}<h3>What happened</h3><ul class="lg">${U.log(c, 8)}</ul>${died || (L && c.t - L.t < gap) ? U.btn('sheet', 'report', 'See the last trip', 'alt') : ''}${U.btn('close', '', 'Carry on')}`; };

// ---------- fights, and coming home ----------
let told = 0;
X.judge = c => { if (!G.live || document.hidden || c !== U.c || G.online || $('app').hidden) return false; // nobody watching: the plan decides at once
  U.cancelLook?.(); U.fighting = 1; U.close(); U.tab = 'adv'; U.sub.adv = 'now'; U.paint(1);
  G.fights.open(X.spec(c)).then(r => { U.fighting = 0; if (!c.trip || !c.trip.hunted) return; X.settle(c, {result:r.win ? 'win' : r.how === 'fled' ? 'away' : r.how === 'dropped' ? 'dropped' : 'dead', hp:r.hp, cd:r.cd, used:r.used}); U.save(1); if (r.win && c.spoils) U.show('spoils'); U.paint(1); }); };
// A pull you fight yourself. What wanders in was rolled before it starts; only the picture of the fight knows, and it doesn't tell.
X.pull = (c, pack) => {
  if (!G.live || !G.fights.pack || !G.stage?.on || G.stage.manual && !G.fights.step || c !== U.c || G.online) return false; const flat = ([type, o]) => ({...o, type}), K = G.ROAD, t = c.trip, adds = [], cues = [], sp = X.spec(c, {n:'', race:c.race, cls:c.cls, lvl:c.lvl, rate:{dps:1, hps:0, ehp:1, hp:1}, eq:{}});
  if (pack.party) {
    U.cancelLook?.(); U.fighting = 1; U.close();
    G.fights.pack(X.partyScene(c, pack)).then(r => {
      U.fighting = 0;
      if (c.trip !== t || t.pull !== pack) return;
      if (r.F?.over) X.settlePull(c, X.partyResult(r.F));
      else X.dropPull(c);
      U.save(1); U.paint(1);
    }).catch(error => {
      console.error(error); U.fighting = 0;
      if (c.trip === t && t.pull === pack) X.dropPull(c);
      U.save(1); U.paint(1);
    });
    return true;
  }
  if(!pack.field)for (let s = 1; s < 90; s++) { const p = s < K.joinFrom ? (K.joinPull + K.noise * (t.streak || 0)) / K.joinFrom : K.joinSec; if (adds.length < 2 && Math.random() < p) adds.push({at:s, mob:flat(X.wanderer(c))}); else if (Math.random() < p) cues.push({at:s}); }
  U.cancelLook?.(); U.fighting = 1; U.close(); const known = pack.mobs.map(flat), more = [...adds.map(a => a.mob), ...pack.help.map(flat)];
  G.fights.pack({field:pack.field, opening:pack.opening, seed:pack.seed, streak:Math.min(10, pack.streak + 1), look:sp.look, place:sp.place, hour:sp.hour, me:{...sp.me, manualOnly:pack.me.manualOnly, res:pack.me.res ?? undefined}, mobs:known, adds, cues, help:pack.help.map(flat)}).then(r => {
    U.fighting = 0; if (c.trip !== t || !t.pull) return; const s = G.cur(c), F = r.F, all = known.slice(); if(pack.field)all.push(...(pack.came||[]).map(flat)); else for (const f of (F ? F.foes : []).slice(all.length)) all.push(more.find(m => m.n === f.n && m.level === f.level) || more[0]);
    X.settlePull(c, {ground:F && {x:F.a.x,z:F.a.z},win:r.win, how:r.win ? 'win' : r.how === 'lose' ? 'death' : 'clear', hp:r.hp / s.hp, res:r.res == null ? null : r.res / 100, kills:r.kills, cd:r.cd, used:r.used, secs:r.secs, mobs:all.map(m => [m.type, m]), played:!!F && F.a.touched > r.secs / 2}); U.save(1); U.paint(1);
  }).catch(x => { console.error(x); U.fighting = 0; X.dropPull(c); U.paint(1); }); return true;
};
const news = c => { const L = c.last; if (!L || L.t === told || U.tailor) return; told = L.t; if ((!c.trip && !c.fly || L.how==='death') && !U.sheet && !U.fighting && !document.hidden) { U.show('report'); if (G.stage && G.stage.sound) Sound.play(L.how === 'death' ? 'lose' : L.at===1&&G.story(c)?.solved?'bell':'win'); } };
let lastPaint = 0;
const tick = () => {
  const c = U.c; if (!c || paused || G.online || $('app').hidden) return; const gap = now() - c.t - (c.carry || 0);
  if (gap > 30 && !U.fighting) return catchUp(); if (gap > 0) { G.live = document.hidden ? 0 : 1; G.advance(c, gap); }
  if (document.hidden) return;
  if(c.trip?.roam&&!U.fighting&&G.live&&X.patrolContact(c))U.paint(1);
  U.stage(); if (Date.now() - lastPaint > 1000) { lastPaint = Date.now(); chores(c); news(c); U.paint(); }
};
setInterval(tick, 100);
setInterval(() => { if (!G.acct || !U.c || paused) return; U.save(); const k = G.acct.chars.map(c => [c.lvl, c.spec, JSON.stringify(c.eq), c.st.dung].join()).join('|'); if (synced && N.state === 'online' && (k !== pubKey ? Date.now() - lastPub > 6e4 : Date.now() - lastPub > 9e5)) { pubKey = k; lastPub = Date.now(); N.publish(G.acct.chars).catch(x => console.warn('armory', x)); } }, 15000);
document.addEventListener('visibilitychange', async () => { if (document.hidden) return U.save(1); if (N.db && synced && !paused) try { const s = await N.loadSave(); if (s && s.dev !== dev && s.claim > claim) { const o = JSON.parse(s.s); if (good(o)) { adopt(o); claim = Date.now(); catchUp(); U.paint(1); cloud(); } } } catch (x) {} });
addEventListener('pagehide', () => U.save(1));
N.cb = k => { if (k !== 'state' && G.acct && U.c) U.paint(); };

// ---------- creation ----------
const NM = {A:['Aldric','Brenna','Corwin','Elspeth','Garrick','Lyra','Osmund','Thalia'], H:['Drakka','Garnok','Mogra','Ruk','Shazra','Tavok','Urzul','Zenja']}, SN = ['Ashford','Brightwood','Dawnstrider','Emberfell','Ironvale','Stormcrest','Thornhill','Winterbourne'];
const mk = U.mk = {name:'', sur:''};
let shown = null;
const framePreview = () => {
  if (U.tailor) return;
  const root = $('intro');
  if (root.hidden || root.className !== 'mk' || !G.stage?.framing) return;
  if (matchMedia('(min-width:1000px) and (min-height:660px)').matches) return G.stage.framing(0,.13);
  const rect = root.querySelector('form').getBoundingClientRect();
  G.stage.framing(rect.left ? rect.width / innerWidth : 0, rect.left ? 0 : rect.height / innerHeight);
};
addEventListener('resize', framePreview);
const preview = () => {
  if (U.tailor) return;
  if (!shown || $('intro').hidden || $('intro').className !== 'mk' || !G.stage) return;
  shown.t = now();
  if (G.stage.on) G.stage.look(shown);
  else {
    const flat = $('flat'), key = shown.race + shown.cls + shown.body;
    if (flat.dataset.k !== key) {
      flat.dataset.k = key;
      flat.innerHTML = G.scene(U.lookOf(shown)) + `<svg class="hero" viewBox="0 0 130 170" aria-hidden="true">${U.heroOf(shown)}</svg>`;
    }
  }
};
const intro = () => {
  const root = $('intro'), old = root.querySelector('#creation'), y = old?.scrollTop || 0;
  const R = Object.entries(G.RACES).filter(([, r]) => r.f === mk.f), r = G.RACES[mk.race], S = G.SPECS[mk.cls];
  const pk = (k, v, l, on, off) => `<button type="button" data-a="mk" data-v="${k}:${v}" aria-pressed="${on}" ${off ? 'disabled' : ''}>${l}</button>`;
  if (!shown || shown.race !== mk.race || shown.cls !== mk.cls || shown.spec !== mk.spec || shown.lvl !== mk.lvl) {
    shown = G.newChar('A', '', mk.race, mk.cls);
    shown.spec = mk.spec;
    shown.t = now();
    if (mk.lvl > 1) boost(shown, mk.lvl);
    X.first(shown);
  }
  shown.body = mk.body; shown.appearance = G.look(mk);
  shown.preview = true;
  root.hidden = false;
  $('app').hidden = true;
  root.className = 'mk';
  const classArt={warrior:'S',paladin:'M',hunter:'ra',rogue:'d',mage:'wa2',shaman:'a',priest:'T',warlock:'of',druid:'ne'};
  const lineage=k=>{
    const i=Object.keys(G.RACES).indexOf(k)+(mk.body==='female'?10:0);
    return `<span class="faceTile" style="background-position:${i%5*25}% ${Math.floor(i/5)*100/3}%"></span>`;
  };
  const side = G.t(r.n).split(' (')[0];
  const h = `<div class="crest">
    <h1><svg viewBox="-32 -31 64 66" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M0 30V-28m-5 9 5-10 5 10M-6 19l6 6 6-6M-6 24l6 6 6-6"/>
      <path d="M0 12C-7-8-26 6-29-23M0 12C7-8 26 6 29-23M-26-12l9 2-3-15M26-12l-9 2 3-15M-9-16l2 19M9-16 7 3"/>
      <path d="M-22 4q12 0 17 12Q-17 14-22 4M22 4Q10 4 5 16Q17 14 22 4" fill="currentColor"/>
    </svg>Sherwood Idle</h1>
    <div class="lineage"><strong>${e(S[mk.spec].n)} ${e(G.CLASSES[mk.cls].n)}</strong><span>Level ${mk.lvl} &nbsp;·&nbsp; ${e(side)}</span></div>
  </div>
  <form id="creation">
    <div class="origin">
    <header><h2>Create character</h2>${U.settingsButton}${G.acct?.chars.length ? '<button type="button" data-a="back">Cancel</button>' : ''}</header>
    <div class="pair factions">
      <section><h3>Faction</h3><div class="picks">${pk('f','A','n_5470',mk.f==='A')}${pk('f','H','n_5472',mk.f==='H')}</div></section>
      <section><h3>Body</h3><div class="picks">${pk('body','male','Male',mk.body==='male')}${pk('body','female','Female',mk.body==='female')}</div></section>
    </div>
    <section class="heritage"><h3>Race</h3>
      <div class="picks">${R.map(([k,x]) => pk('race',k,lineage(k)+e(G.t(x.n).split(' (')[0]),k===mk.race)).join('')}</div>
      <details ${old?.querySelector('details[open]')?'open':''}><summary>${e(side)} traits</summary><ul>${r.t.map(t => `<li>${e(t)}</li>`).join('')}</ul></details>
    </section>
    <button type="button" class="customize" data-a="customize" data-v="new">Customize appearance</button>
    </div>
    <div class="profession">
    <section class="classes"><h3>Class</h3><div class="picks">${Object.entries(G.CLASSES).map(([k,x]) => pk('cls',k,`<span class="ic">${G.icon({slot:classArt[k]})}</span>${x.n}`,k===mk.cls,!r.c.split(' ').includes(k))).join('')}</div></section>
    <section><h3>Specialization</h3><div class="picks spec">${S.map((s,i) => pk('spec',i,`${s.n}<small>${s.role==='tank'?'Tank':s.role==='heal'?'Healer':'Damage'}</small>`,i===mk.spec)).join('')}</div></section>
    ${G.online ? '' : `<section class="startLevel"><h3>Start at level</h3><div class="picks">${[1,20,40,60].map(l => pk('lvl',l,l,l===mk.lvl)).join('')}</div>${mk.lvl>1 ? '<p>Preview characters start geared and cannot trade.</p>' : ''}</section>`}
    </div>
    <div class="birth"><div class="pair"><label>First name<input type="text" id="mkname" maxlength="12" autocomplete="off" value="${e(U.f.mkname ?? mk.name)}"></label><label>Surname<input type="text" id="mksur" maxlength="16" autocomplete="off" value="${e(U.f.mksur ?? mk.sur)}"></label></div>
    ${U.btn('create','','Enter Sherwood','cta')}</div>
  </form>`;
  root.innerHTML = G.th(h);
  $('creation').scrollTop = y;
  G.stage?.pause(false);
  framePreview();
  preview();
};
setInterval(preview, 120);
U.creationModel = () => shown;
U.redrawIntro = intro;
// A character that starts higher up, dressed for it. Marked as a test character, which keeps it off the player market.
const boost = (c, l, outfit) => {
  c.lvl = l;
  c.test = 1;
  G.autoTalents(c);
  // Keep exactly the gear seen during creation, including the weapon.
  if (outfit) {
    c.eq = {...outfit.eq};
    c.sb = {...outfit.sb};
    c._d = 1;
  } else {
    for (let i = 0; i < 80; i++) {
      const g = G.randomGear(l + 1, l >= 40 ? 3 : 2, c.cls, G.weights(c), l), u = G.upgrade(c, g);
      if (u?.can && u.pct > 0) { c.bag[g] = 1; G.equip(c, g, u.p); }
    }
  }
  c.bag = {[l < 35 ? 'n_4037' : 'n_4043']:10};
  c.set.potion = Object.keys(c.bag)[0];
  c.gold = l * 1e4;
  for (const z of G.ZONES) if (z.hi < l - 4) c.zones[z.n] = z.q;
};
// Only opening creation rolls a new draft. Redraws preserve every edit.
const openCreation = () => {
  const pick = choices => choices[Math.floor(Math.random()*choices.length)];
  const race=pick(Object.keys(G.RACES)), origin=G.RACES[race];
  const cls=pick(origin.c.split(' '));
  Object.assign(mk,{race,cls,f:origin.f,body:pick(['male','female']),
    appearance:G.randomAppearance(),spec:0,lvl:1});
  // A new run gets its own draft and rig, even when randomization picks
  // the same race and class. Redrawing an open form still preserves edits.
  shown=null;
  if(G.stage?.on){
    DemoBodies.request(DemoBodies.id(mk));
    G.stage.beginCreation();
  }
  U.f.mkname = G.util.pick(NM[mk.f]); U.f.mksur = G.util.pick(SN);
  intro();
};
const enter = () => { U.close(); $('intro').hidden = true; $('app').hidden = false; U.paint(1); U.stage(); };
Object.assign(U.acts, {
  mk:v => {
    const [k, x] = v.split(':');
    if (String(mk[k]) === x) return;
    mk[k] = k === 'spec' || k === 'lvl' ? +x : x;
    if (k === 'f') mk.race = x === 'A' ? 'human' : 'orc';
    if (!G.RACES[mk.race].c.split(' ').includes(mk.cls)) {
      mk.cls = 'warrior';
      mk.spec = 0;
    }
    if (k === 'cls') mk.spec = 0;
    intro();
    $('creation').querySelector('[data-v="' + v + '"]')?.focus({preventScroll:true});
  },
  create:() => { const ok = s => s.replace(/[^\p{L}' -]/gu, '').trim(), a = ok(U.f.mkname || ''), b = ok(U.f.mksur || ''); if (a.length < 2) throw Error('Pick a first name of at least two letters.'); if (G.acct && G.acct.chars.length >= X.slots(G.acct)) throw Error('You have no room for another character yet.'); const c = G.newChar(a, b, mk.race, mk.cls); c.spec = mk.spec; c.body=mk.body; c.appearance=G.look(mk); c.t = now(); if (!G.acct) G.acct = {v:1, leg:{}, chars:[], cur:''}; if (U.c && (U.c.trip || U.c.fly)) throw Error('Get your other character back to an inn first.'); if (U.c) park(U.c); G.acct.chars.push(c); G.acct.cur = c.id; if (mk.lvl > 1) boost(c, mk.lvl, shown?.cls === c.cls && shown.lvl === mk.lvl && shown.spec === c.spec ? shown : null); else G.give(c, 'n_4106', 3, 1), c.set.potion = 'n_4106'; const inn = X.debut(c); G.log(c, `Welcome to ${inn.n}.`, 'ding'); mk.lvl = 1; told = 0; U.tab = 'adv'; U.sub.adv = 'now'; U.f = {}; claim = claim || Date.now(); enter(); U.show('welcome'); U.save(1); },
  back:enter, newchar:() => { U.close(); openCreation(); }, swap:(id, c) => { if (c.trip || c.fly) throw Error('Get back to an inn first.'); park(c); told = 0; G.acct.cur = id; const x = U.c; G.advance(x, Math.max(0, now() - x.t)); told = x.last ? x.last.t : 0; U.f = {}; U.close(); U.tab = 'adv'; U.sub.adv = 'now'; U.save(1); },
  slot:() => U.order('slot').then(() => U.toast('There is room for one more')),
  skipTime:v => { if (U.fighting) return; skew += +v; U.close(); catchUp(); },
  delchar:(v, c) => { if ((U.f.delname || '').trim().toLowerCase() !== c.name.toLowerCase()) throw Error('The name does not match.'); const issue=X.openCommission(G.acct,c);if(issue)throw Error(issue); G.acct.chars = G.acct.chars.filter(x => x !== c); U.close(); U.f = {}; if (G.acct.chars[0]) { G.acct.cur = G.acct.chars[0].id; const x = U.c; G.advance(x, Math.max(0, now() - x.t)); U.save(1); } else { try { localStorage.removeItem(KEY); } catch (x) {} cloud(); openCreation(); } },
  exp:async () => { await navigator.clipboard.writeText(btoa(unescape(encodeURIComponent(JSON.stringify(pack()))))); U.toast('Backup copied. Paste it somewhere safe.'); },
  impgo:() => { let o; try { o = JSON.parse(decodeURIComponent(escape(atob($('imptext').value.trim())))); } catch (x) {} if (o && o.v === 1) throw Error('That backup is from before the new names, so this version can’t read it.'); if (!good(o) || !o.chars.length) throw Error('That is not a Sherwood Idle backup.'); adopt(o); U.close(); catchUp(); U.save(1); },
});
const park = c => { G.setAct(c, null); };
const advice={
  warrior:'Approach one enemy. Hold Attack and build rage before pulling another.',
  rogue:'Circle behind a lone enemy. Let energy recover between strikes.',
  mage:'Open from range. Back away while your spells slow the pursuit.',
  hunter:'Shoot from open ground. Keep moving to stay out of reach.',
  priest:'Open at range. Save enough mana to heal after the pull.',
  warlock:'Open with a spell and keep some space while damage builds.',
  druid:'Pull one enemy at a time and keep mana for a heal.',
  shaman:'Open with a spell, then meet the enemy in melee.',
  paladin:'Start in melee. Save enough mana to heal between fights.'
};
U.sheets.firstFire=c=>U.head('Your first campfire',G.t(U.at(c.at).n))+
  (c.fireLesson?
  `<div class="list"><div class="row"><b class="gold">1</b><div class="m"><b>Build a fire</b><small>The inn lends you a basic kit. Make future kits with Cooking.</small></div></div>
   <div class="row"><b class="gold">2</b><div class="m"><b>Add a First Aid Kit</b><small>You already know First Aid. This feature adds ${G.CAMPFX.sta(c.lvl).sta} Stamina for an hour.</small></div></div></div>
   <p class="lead">Nearby campers can contribute other features. Lighting a fire starts the normal camp cooldown.</p>
   ${U.btn('lightLesson','','Light fire with First Aid Kit','cta',c.campcd>c.t)}`:
   '<p class="good">Your fire is lit. Check Campfire for the remaining time.</p>')+
  U.btn('sheet','welcome','Back to the trail','alt');
U.acts.lightLesson=async()=>{
  await U.order('roam',{op:'firstFire'});
  U.close();U.show('welcome');
};
U.sheets.starter=c=>{
  const route=X.localTrail(c),step=c.lvl<5?0:c.lvl<7?1:c.lvl<9?2:3;
  return U.head('Hunting grounds',G.t(route[0]?.z||c.qzone))+
    `<p class="lead">${advice[c.cls]||''} Return with your n_5821 in Bags or walk home.</p>
    <div class="list">${route.map((p,i)=>{
      const path=X.route(c,c.at,p.i,true);
      return `<div class="row"><div class="m"><b>${e(G.t(p.n))}</b>
        <small>Levels ${p.lo}–${p.hi} · ${path?U.dur(path.sec):'Across the sea'}</small>
        ${i===step?'<small class="good">Suggested for you</small>':''}</div>
        ${U.btn('trail',p.i,'Go',i===step?'cta':'alt',!path)}</div>`;
    }).join('')}</div>`+U.btn('sheet','fly','Flight paths & crossings','alt');
};
U.acts.trail=async v=>{
  await U.order('roam',{op:'trail',place:+v});
  U.close();U.tab='adv';U.sub.adv='now';
};
U.sheets.welcome = c => {
  const p = X.aim(c), q = p && G.nextQuest(c,G.ZONE[p.z]);
  if (c.patrols && !c.st.kills && q?.s?.leader) {
    return `<div class="firstLight">
      <small>Welcome to ${e(U.at(c.at).n)}</small>
      <h2>${e(G.t(p.n))}</h2>
      ${G.story(c)?.entry?'<p class="gold">'+e(G.story(c).entry[0])+'</p>':''}
      <p>${advice[c.cls]||'Approach one creature at a time.'}</p>
      ${c.fireLesson&&!(c.campcd>c.t)?U.btn('sheet','firstFire','Light your first campfire','alt'):c.camp?.until>c.t?'<p class="good">Campfire · '+U.fxText(G.CAMPFX.sta(c.lvl))+' · '+U.dur(c.camp.until-c.t)+'</p>':''}
      ${U.btn('firstHunt','','Begin the hunt','cta')}
      <div>${U.btn('close','','Explore the inn','alt')}${U.btn('sheet','out','Plan a trip','alt')}</div>
    </div>`;
  }
  return U.head(`Welcome to ${e(U.at(c.at).n)}`) +
    (q?.s?.leader ? `<div class="contract"><h3>${e(q.n)}</h3><p>Follow the tracks of <b>${e(q.s.aim[0][1])}</b> to draw out <b>${e(q.s.leader)}</b>. Choose your reward during the hunt.</p><div class="rewardPreview">${G.huntRewards(c,q).map(id=>U.ico(id)).join('<span>or</span>')}</div></div>` : '') +
    `<p>${c.patrols ? 'Approach a creature to engage. Hold Attack to fight. ' + (X.mastery(c,p?.z)?.need === 3 ? 'Defeat the first three leaders to unlock automatic patrols here.' : 'Finish the first local quest to unlock automatic patrols here.') : 'Fights continue while you’re away.'} Bring your haul to an inn to keep it safe.</p>${q?.s?.leader ? U.btn('firstHunt','','Begin the hunt','cta') : ''}<div class="btns fill">${U.btn('sheet', 'out', 'Plan a trip', q?.s?.leader?'alt':'')}${U.btn('close', '', 'Explore the inn', 'alt')}</div>`;
};
if (!G.online) { const menu = U.sheets.menu; U.sheets.menu = c => menu(c).replace('<h3>Your save</h3>', G.online ? '$&' : `<h3>Only in this preview</h3><p class="lead">Skips real waiting so you can see what a longer trip does.</p><div class="btns">${U.btn('skipTime', 3600, 'Skip 1 hour', 'alt')}${U.btn('skipTime', 28800, 'Skip 8 hours', 'alt')}</div>$&`); }

const start = async d => {
  if (d && d.tab && U.subs[d.tab]) { U.tab = d.tab; Object.assign(U.sub, d.sub); } const L = local(); if (good(L)) { adopt(L); claim = L.claim || 0; }
  const show = () => { if (G.acct && U.c) { enter(); catchUp(); } else { openCreation(); } };
  if (G.acct && U.c) { show(); N.start().then(sync); } else { await Promise.race([N.start(), new Promise(r => setTimeout(r, 8000))]); if (N.db) await sync(); if (!G.acct || !U.c) { show(); if (!N.db) { const t = setInterval(() => { if (N.db) { clearInterval(t); sync(); } if (N.state === 'solo') clearInterval(t); }, 500); } } }
};
const sync = async () => { // the newer of this browser's save and the account's save wins
  if (!N.db) return U.paint(); try { const s = await N.loadSave(), o = s && JSON.parse(s.s), L = local(); if (good(o) && o.chars.length && (!good(L) || !L.chars.length || (s.dev !== dev && s.savedAt > L.savedAt) || !G.acct)) { adopt(o); enter(); catchUp(); } claim = Date.now(); synced = 1; if (U.c) await cloud(); } catch (x) { console.warn('sync', x); setTimeout(sync, 15000); } U.paint(); };
const hot = self.claude && self.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => { U.save(1); return {tab:U.tab, sub:U.sub}; });
G.boot = () => hot && hot.ready ? hot.ready(start) : start({}); // called by online.js unless a game server is running the characters
U.enter = enter; U.intro = openCreation;
}
