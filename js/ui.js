// Interface core: helpers, painting, tabs, clicks and the live parts of the screen. The living picture itself is scene/stage.js.
// Views return HTML strings; clicks go through data-a (action) and data-v (argument) to U.acts.
{
const G = globalThis.WI, N = G.net;
const U = G.ui = {tab:'adv', sub:{adv:'now', map:'map', chr:'gear', mkt:'browse', soc:'armory'}, views:{}, acts:{}, sheets:{}, sheet:null, f:{}, open:{}};
const $ = id => document.getElementById(id);
const e = U.e = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const n = U.n = x => Math.round(x).toLocaleString('en-US');
U.money = v => { v = Math.max(0, Math.round(v)); const g = Math.floor(v / 1e4), s = Math.floor(v / 100) % 100, c = v % 100; return `<span class="co">${g ? `<span class="g">${n(g)}<i>g</i></span>` : ''}${s && g < 1000 ? `<span class="s">${s}<i>s</i></span>` : ''}${(c && g < 10) || (!g && !s) ? `<span class="c">${c}<i>c</i></span>` : ''}</span>`; };
U.dur = s => { s = Math.max(0, Math.round(s)); return s >= 86400 ? `${Math.floor(s / 86400)}d ${Math.floor(s % 86400 / 3600)}h` : s >= 3600 ? `${Math.floor(s / 3600)}h ${Math.floor(s % 3600 / 60)}m` : s >= 60 ? `${Math.floor(s / 60)}m` : `${s}s`; };
U.btn = (a, v, label, cls = '', off) => `<button type="button" class="btn ${cls}" data-a="${a}" data-v="${e(v)}" ${off ? 'disabled' : ''}>${label}</button>`;
U.link = id => { const it = G.item(id); return it ? `<button type="button" class="it q${it.q}" data-a="item" data-v="${e(id)}">${e(it.n)}</button>` : ''; };
U.ico = (id, q, up, a = 'item') => { const it = G.item(id); return it ? `<button type="button" class="ic q${it.q}${up ? ' up' : ''}" data-a="${a}" data-v="${e(id)}" aria-label="${e(it.n)}${q > 1 ? ', ' + q : ''}">${G.icon(it)}${q > 1 ? `<em>${q > 9999 ? Math.floor(q / 1000) + 'k' : q}</em>` : ''}</button>` : ''; };
U.bar = (p, l, r = '', col = '') => `<div class="pbar"><i style="width:${Math.max(0, Math.min(100, p * 100)).toFixed(1)}%${col ? `;background:${col}` : ''}"></i><span><span>${l}</span><span>${r}</span></span></div>`;
U.chips = (a, cur, opts) => `<div class="chips">${opts.map(([v, l]) => `<button type="button" data-a="${a}" data-v="${e(v)}" aria-pressed="${cur == v}">${l}</button>`).join('')}</div>`;
U.head = (t, s, pic = '') => `<div class="head">${pic}<div><h2>${t}</h2>${s ? `<small>${s}</small>` : ''}</div><button type="button" class="x" data-a="close" aria-label="Close">×</button></div>`;
U.nm = c => `<bdi>${e(c)}</bdi>`; // a name a player typed: shown as it is
U.at = i => G.PLACE[i];
U.name = c => `${c.name} ${c.sur}`.trim();
U.con = (c, l) => { const d = l - c.lvl; return d >= 5 ? 'd4' : d >= 3 ? 'd3' : d >= -2 ? 'd2' : G.mobXP(c.lvl, l) > 0 ? 'd1' : 'd0'; };
Object.defineProperty(U, 'c', {get:() => G.acct && G.acct.chars.find(c => c.id === G.acct.cur)});
let tt; U.toast = m => { const t = $('toast'); t.textContent = G.t(m); t.className = 'on'; clearTimeout(tt); tt = setTimeout(() => t.className = '', 2800); };

// ---------- painting ----------
const TABS = U.tabs = [
  ['adv','Road','R',{slot:'s'}],['map','Map','M',{slot:'of',n:'Tome'}],
  ['chr','Character','C',{slot:'he'}],['bags','Bags','B',{g:'bag'}],
  ['mkt','Market','A',{g:'coin',v:10000}],['soc','People','P',{slot:'sd'}]
];
// The road panels and Bags have their own buttons but share their parent view state.
const ROAD_PANELS = [['dung','Dungeons'],['raid','Raids'],['camp','Campfire'],['log','Log']];
const activeTab = () => U.tab === 'adv' && !U.dock() ? U.sub.adv : U.tab === 'chr' && U.sub.chr === 'bags' ? 'bags' : U.tab;
document.addEventListener('keydown', ev => {
  if (G.shrine?.active || ev.defaultPrevented || ev.isComposing || !U.c || $('app').hidden || U.tailor || U.fighting ||
      U.hold || ev.target.closest('#kit,#tailor') || document.querySelector('#kit.open')) return;
  if (ev.key === 'Tab' && U.sheet) {
    const controls = [...$('sheet').querySelectorAll('button,input,textarea,select,summary,a[href],[tabindex]')]
      .filter(el => el.tabIndex >= 0 && !el.matches(':disabled') && el.getClientRects().length);
    const i = controls.indexOf(document.activeElement);
    if (i < 0 || (ev.shiftKey ? i === 0 : i === controls.length - 1)) {
      ev.preventDefault();
      (controls[ev.shiftKey ? controls.length - 1 : 0] || $('sheet')).focus();
    }
    return;
  }
  if (ev.repeat || ev.metaKey || ev.ctrlKey || ev.altKey) return;
  if (ev.key === 'Escape') {
    if (U.sheet) U.acts.close();
    else if (!$('loot').hidden) U.acts.hideLoot();
    else if (!U.dock()) U.acts.tab('adv');
    else return;
    ev.preventDefault();
    U.paint(1);
    return;
  }
  if (U.sheet || ev.target.closest('input,textarea,select,[contenteditable]')) return;
  if (ev.key === ",") { ev.preventDefault(); U.acts.settings(); return; }
  if (!U.shortcuts) return;
  if(U.desktop?.active&&U.field(U.c))return;
  // A is also the Market shortcut. Leave movement keys to the deck.
  if(U.dock()&&U.c.fly&&G.road.crossing(U.c)&&/^Key[WASD]$/.test(ev.code))return;
  const key = TABS.find(t => t[2] === ev.key.toUpperCase());
  if (key) { ev.preventDefault(); U.acts.tab(key[0]); U.paint(1); }
});
const SUBS = {adv:[], map:[['map','Map'],['nearby','Nearby'],['war','War']], chr:[['gear','Gear'],['bags','Bags'],['rot','Fighting'],['tal','Talents'],['jobs','Skills'],['leg','Legacy']], mkt:[['browse','Auction house'],['mine','My auctions'],['shop','Vendors'],['trade','Trade camp']], soc:[['armory','Armory'],['ranks','Rankings'],['pvp','Battlegrounds'],['chat','Chat']]};
U.subs = SUBS;
// All text goes through G.th, which gives the world's things their own names. Whatever a player typed is wrapped in <bdi>.
const put = U.put = (el, h) => { if (el._h !== h) { el._h = h; el.innerHTML = G.th(h); return true; } };
let down = 0; addEventListener('pointerdown', () => down = Date.now(), true); for (const x of ['pointerup','pointercancel']) addEventListener(x, () => setTimeout(() => down = 0, 60), true);
U.pressing = () => down && Date.now() - down < 1200;
const typing = box => { const a = document.activeElement; return a && box.contains(a) && /INPUT|SELECT|TEXTAREA/.test(a.tagName) && a.type !== 'checkbox'; };
const wide = () => innerWidth >= 900;
U.dock = () => U.tab === 'adv' && U.sub.adv === 'now';
// Live counters and selection changes can replace the focused navigation button.
const paintNav = (el, html) => {
  const focus = el.contains(document.activeElement) && document.activeElement.dataset.v;
  if (put(el, html) && focus) el.querySelector('[data-v="' + focus + '"]')?.focus({preventScroll:true});
};
let lastView;
const FLAME = 'M12 1q8 7 7 14 2 0 3-3 1 11-10 13Q1 24 3 13q1 4 4 4-1-9 5-16z';
U.paint = force => {
  if(U.tailor) return;
  const c = U.c; if (!c || $('app').hidden) return; if (U.hold || (!force && U.pressing())) return;
  const app = $('app'); app.dataset.tab = U.tab; app.toggleAttribute('data-dock', U.dock()); app.toggleAttribute('data-field',!!U.field(c));
  const need = G.XP[c.lvl], p = c.lvl < 60 ? c.xp / need : 1, mail = U.mail ? U.mail() : 0, tp = G.talPoints(c) - G.talSpent(c), L = c.life || {}, pct = G.road.lifePct(c);
  put($('top'), `<button type="button" class="who" data-a="sheet" data-v="menu" aria-label="Characters and settings"><span class="ring" style="--p:${(p * 100).toFixed(0)};--q:${c.lvl < 60 ? Math.min(100, (p + c.rest / need) * 100).toFixed(0) : 0}">${c.lvl}</span><span><b>${U.nm(U.name(c))}</b><small>${G.spec(c).n} ${G.CLASSES[c.cls].n}${c.lvl < 60 ? `, ${Math.floor(p * 100)}%` : ''}</small></span></button>
   <div class="r">${U.money(c.gold)}<small>${c.trip ? 'carried' : 'in your purse'}</small></div><button type="button" id="life" data-a="sheet" data-v="life" aria-label="${L.on ? 'Your one life' : 'Your one life is spent'}"><svg class="flame ${L.on ? '' : 'out'}" viewBox="0 0 24 26" aria-hidden="true"><path d="${FLAME}"/></svg>${L.on ? pct ? `+${pct}%` : '1 life' : 'spent'}</button>`);
  const active = activeTab(), view = c.id + ':' + U.sub[U.tab];
  if (view !== lastView) {
    $('panel').scrollTop = $('subs').scrollLeft = 0;
    lastView = view;
  }
  const roadButtons = ROAD_PANELS.map(([k,label]) =>
    `<button type="button" data-a="tab" data-v="${k}" ${active===k?'aria-current="page" title="Return to Road"':''}><span class="ic">${G.emblem(k)}</span>${label}</button>`
  ).join('');
  const icons = TABS.map(([k,label,hotkey,icon])=>{
    const count=k==='mkt'?mail:k==='chr'?tp:k==='adv'&&c.trip?.hunted&&!U.dock()?'!':0;
    const info=k==='bags'?` · ${G.used(c)} / ${G.slots(c)}`:'';
    return `<button type="button" data-a="tab" data-v="${k}" ${U.shortcuts ? `aria-keyshortcuts="${hotkey}"` : ""} title="${label}${U.shortcuts ? " ("+hotkey+")" : ""}${info}${active===k&&!U.dock()?' · Return to Road':''}" ${active===k?'aria-current="page"':''}>
      <span class="ic">${G.emblem?G.emblem(k):G.icon(icon)}<kbd aria-hidden="true">${hotkey}</kbd></span>${label}${count?`<span class="dot">${count}</span>`:''}</button>`;
  }).join('');
  paintNav($('tabs'), `<div class="iconTabs">${icons}</div><div class="roadTabs">${roadButtons}</div>`);
  $('subs').hidden = !SUBS[U.tab].length;
  paintNav($('subs'), SUBS[U.tab].map(([k, l]) => `<button type="button" data-a="sub" data-v="${k}" aria-pressed="${U.sub[U.tab] === k}">${l}</button>`).join(''));
  if (force || !typing($('panel'))) { const v = U.sub[U.tab]; put($('panel'), U.views[v](c)); if (U.after[v]) U.after[v](c); }
  if (U.sheet?.[0] === 'report' && (c.trip || c.fly) && c.last?.how!=='death') U.close();
  if (U.sheet && (force || !typing($('sheet')))) {
    const sheet = $('sheet');
    if (put(sheet, U.sheets[U.sheet[0]](c, U.sheet[1]) || '')) {
      sheet.setAttribute('aria-label', sheet.querySelector('h2')?.textContent || 'Details');
      const close = sheet.querySelector('.head .x');
      if (inspection && close) {
        close.textContent = '‹';
        close.setAttribute('aria-label', 'Back to list');
        close.title = 'Back to list';
      }
    }
  }
  G.explore?.sync(c);
  U.live(); frame(); U.paintLoot(c); U.paintRoadChat(c); U.checkPreview?.();
  U.desktop?.paint(c);
  U.watchPaint?.(c);
  const portrait=$('unitFace');
  if(portrait && G.stage.face) G.stage.face(c,portrait);
};
U.after = {};
const frame = () => { if (U.fighting) return; // the picture slides out from under the panel, and rests while the panel covers it
  if (!G.stage) return;
  if (U.sheet?.[0] === 'welcome' && $('sheet').querySelector('.firstLight')) {
    if (innerHeight<=480) G.stage.framing?.(.48,0);
    else G.stage.framing?.(0,Math.min(.42,$('sheet').offsetHeight / innerHeight));
    G.stage.pause(false); return;
  }
  const s = $('side').getBoundingClientRect(), dock = U.dock(); if (U.field(U.c)) {
    G.stage.framing?.(wide()?.11:0,wide()?.055:.23);
    G.stage.pause(false); return;
  }
  if (wide()) { G.stage.framing && G.stage.framing(s.width / innerWidth, 0); G.stage.pause(!!U.fighting); }
  else { if (dock && G.stage.framing) G.stage.framing(0, Math.min(.66, (innerHeight - s.top) / innerHeight)); G.stage.pause(!dock || (!!U.sheet && $('sheet').clientHeight > innerHeight * .6)); } };
addEventListener('resize', () => U.paint(1));
// Only return to browsing views. Orders and completed actions must not reopen stale prompts.
const lists = new Set(['sale','drops','haul','report','inst','rec','slot','worn','insp','away','out','orders']);
let inspection;
U.show = (k, v) => {
  U.cancelLook?.();
  const sheet = $('sheet');
  if (!U.sheet) U.back = document.activeElement;
  inspection = (k === 'item' || k === 'relics') && lists.has(U.sheet?.[0])
    ? {parent:U.sheet, scroll:sheet.scrollTop, index:[...sheet.querySelectorAll('[data-a]')].indexOf(document.activeElement)}
    : null;
  if (k === 'del') delete U.f.delname;
  U.sheet = [k, v];
  $('shade').hidden = false;
  sheet._h = '';
  U.paint(1);
  sheet.scrollTop = 0;
  sheet.focus({preventScroll:true});
};
const dismiss = () => {
  if (U.sheet?.[0] === 'held') return;
  if (U.sheet) Sound.ui('close');
  if (!inspection) return U.close();
  const {parent, scroll, index} = inspection;
  U.show(...parent);
  const sheet = $('sheet');
  sheet.scrollTop = scroll;
  const source = sheet.querySelectorAll('[data-a]')[index];
  if (source?.dataset.a === 'item' || source?.dataset.v?.startsWith('relics:')) source.focus({preventScroll:true});
};
U.close = () => {
  $('settings')?.close();
  if (!U.sheet) return;
  inspection = null;
  U.sheet = null;
  $('shade').hidden = true;
  const back = U.back;
  U.back = null;
  if (back?.isConnected && back !== document.body) back.focus({preventScroll:true});
  else $('tabs').querySelector('[aria-current]')?.focus({preventScroll:true});
};
// Only user navigation makes a sound. Timer repaints and automatic reports stay quiet.
const menuCues = {bags:'bag',map:'map',chr:'gear',gear:'gear',worn:'gear',mkt:'coins',shop:'coins',
  soc:'page',log:'page',tal:'page',menu:'page',out:'map',raid:'map',dung:'map',adv:'close'};
function menuSound(key) { Sound.ui(menuCues[key] || 'tap'); }
Object.assign(U.acts, {
  tab:v => {
    if (v === activeTab()) v = 'adv';
    if (v !== activeTab()) menuSound(v);
    const roadPanel = ROAD_PANELS.some(([key]) => key === v);
    U.tab = roadPanel ? 'adv' : v === 'bags' ? 'chr' : v;
    if (U.tab === 'adv') U.sub.adv = roadPanel ? v : 'now';
    else if (v === 'bags') U.sub.chr = 'bags';
    else if (v === 'chr' || v === 'map') U.sub[v] = SUBS[v][0][0];
    $('panel').scrollTop = 0;
  },
  sub:v => { if (v !== U.sub[U.tab]) menuSound(v); U.sub[U.tab] = v; $('panel').scrollTop = 0; }, goto:v => { const [t, s] = v.split(':'); menuSound(s || t); U.close(); U.tab = t; if (s) U.sub[t] = s; $('panel').scrollTop = 0; },
  sheet:v => { const i = v.indexOf(':'); menuSound(v.split(':')[0]); i < 0 ? U.show(v) : U.show(v.slice(0, i), v.slice(i + 1)); }, close:dismiss, set:v => { const i = v.indexOf(':'); U.f[v.slice(0, i)] = v.slice(i + 1); }, tog:v => { U.open[v] = !U.open[v]; },
});
const run = async t => {
  const action=t.dataset.a, f=U.acts[action];
  if (!f) return;
  try {
    const equip = ['equip','equipto','upall'].includes(action);
    const before = equip && JSON.stringify(U.c.eq);
    const p = f(t.dataset.v, U.c, t);
    U.paint(1);
    if (p && p.then) { t.disabled = true; await p; U.paint(1); }
    if (equip && before !== JSON.stringify(U.c.eq)) Sound.ui('equip');
    else if (['sell','buy','sellall'].includes(action)) Sound.ui('coins');
    else if (action === 'use' && G.CONS[t.dataset.v]?.kind === 'potion') Sound.play('potion');
    else if (['mk','set','tog','firstHunt','create'].includes(action)) Sound.ui('tap');
  } catch (err) { U.toast(err && err.message && !err.code ? err.message : 'That did not go through. Check your connection and try again.'); console.error(err); U.paint(1); } if (t.isConnected && t.disabled && t.dataset.a) $('panel')._h = $('sheet')._h = '', U.paint(1); };
document.addEventListener('click', ev => { const t = ev.target.closest('[data-a]'); if (t && !t.disabled) return void run(t); if (ev.target === $('shade')) { U.acts.close(); U.paint(1); } const s = ev.target.closest('summary'); if (s && s.dataset.o) { ev.preventDefault(); U.open[s.dataset.o] = !U.open[s.dataset.o]; U.paint(1); } });
document.addEventListener('input', ev => { if (ev.target.id) U.f[ev.target.id] = ev.target.type === 'checkbox' ? ev.target.checked : ev.target.value; });
document.addEventListener('change', ev => { const a = ev.target.dataset.c; if (a) { U.acts[a](ev.target.type === 'checkbox' ? ev.target.checked : ev.target.value, U.c, ev.target); U.paint(!down); } }); // not mid-tap: repainting would swallow the click
document.addEventListener('submit', ev => { ev.preventDefault(); const b = ev.target.querySelector('.btn'); if (b && !b.disabled) run(b); });

// ---------- pictures used on sheets and where there is no 3D ----------
const heroOf = c => { const m = c.eq.mh && G.item(c.eq.mh), o = c.eq.oh && G.item(c.eq.oh), r = c.eq.rg && G.item(c.eq.rg), rg = G.spec(c).auto === 'ranged' && r; return G.hero(c.race, c.cls, rg ? r.wt : m ? m.wt : '', {eq:c.eq, body:c.body, shield:o && o.slot === 'sd', oh:o && o.mel ? o.wt : ''}); };
U.heroOf = heroOf;
const lookOf = U.lookOf = c => c.act && c.act.t === 'inst' ? G.INST[c.act.n].look : G.ZONE[G.PLACE[c.trip ? c.trip.at : c.at || 0].z].look;

// ---------- orders to the road ----------
// Every move goes through U.road(name, args), which answers with '' or a sentence saying why not. A game server replaces it.
U.road = async (name, a = {}) => { const c = U.c, A = G.acct, X = G.road, other = id => A.chars.find(x => x.id === id);
  if (A.chars.length > 1 && /slot|mail|collect|job/.test(name)) for (const x of A.chars) if (x !== c && !x.act) x.t = Math.max(x.t, c.t);
  const m = {cityBatch:()=>X.cityBatch(c,other(a.crafter),a.key),stock:()=>X.stock(c,other(a.crafter),a.r,a.target),supplyCity:()=>X.supplyCity(c,a.key),recruit:()=>X.recruit(A,c),roam:() => X.roam(c, a), start:() => X.start(c, a), go:() => X.go(c, a.place), bank:() => X.bank(c, a.how), order:() => { const m = X.order(c, a.orders); if (!m && a.orders.again === 1 && !c.trip) G.setAct(c, {t:'road'}); if (!m && a.orders.again === 0 && !c.trip && !c.fly) G.setAct(c, null); return m; }, camp:() => X.camp(c), pull:() => X.attack(c, a.chapter), more:() => X.more(c), skip:() => X.skip(c), flee:() => X.flee(c), face:() => X.face(c, a.side), fly:() => X.fly(c, a.to), enter:() => X.enter(c, a.n, a.loop, a.friends), deliver:() => X.deliver(c, a.list), choose:() => X.choose(c, a.item), job:() => X.job(c, other(a.crafter), a.r, a.n), collect:() => (X.collect(A, c), ''), mail:() => X.mail(c, other(a.to), a), slot:() => X.buySlot(A, c), plan:() => { if (a.rotation && Combat.check(a.rotation)) return 'That plan would not work.'; return G.savePlan(c, a.rotation); }}[name];
  return m() || ''; };
U.order = async (name, a) => { const m = await U.road(name, a); if (m) throw Error(m); if (U.save) U.save(); };

// ---------- the live parts, several times a second ----------
const setBar = (id, p) => { const b = $(id); if (b) { const v = `scaleX(${Math.max(0, Math.min(1, p || 0)).toFixed(3)})`; if (b.style.transform !== v) b.style.transform = v; } }, setText = (id, t) => { const b = $(id); if (b && b.textContent !== t) b.textContent = t; };
U.clock = s => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
let flat = '';
// Keep the soundscape running on the simulation clock, even with the canvas paused.
function roadAudio(c) {
  if (!G.stage?.sound || !Sound.on() || U.fighting || document.hidden) return;
  Sound.road(c);
  if (!G.stage.on || G.stage.paused) {
    // Catch-up can batch several hits. Play at most one recent contact.
    const hit = c.F?.ev?.findLast(e => e[1] && (e[0] === 'p' || e[0] === 'm'));
    if (hit) Sound.play(hit[0] === 'p' ? 'flesh' : hit[2] === 'crit' ? 'thud' : 'slash');
  }
}
U.stage = () => { const c = U.c; if (U.tailor) { if(c?.F) c.F.ev.length=0; return; } if (!c || $('app').hidden) return;
  if(c.trip?.roam && $('fieldPad')?.hasAttribute('data-returning'))U.paint(1);
  roadAudio(c); if (G.stage && G.stage.on) G.stage.look(c); else if (c.F) { c.F.ev.length = 0; c.got = null; } if (!G.stage || !G.stage.on) { const k = lookOf(c); if (k + c.id + c.eq.mh !== flat) { flat = k + c.id + c.eq.mh; $('flat').innerHTML = G.scene(k) + `<svg class="hero" viewBox="0 0 130 170" aria-hidden="true">${heroOf(c)}</svg>`; } } U.live(); };
// Something moved. A creature, an enemy player or nothing at all: it looks the same. Turning to it in time takes away their free hit.
const cueEl = document.createElement('button'); let cueWas = ''; cueEl.id = 'cue'; cueEl.type = 'button'; cueEl.dataset.a = 'face'; cueEl.setAttribute('aria-label', 'Something moved. Turn to face it');
cueEl.innerHTML = '<i></i><svg viewBox="0 0 60 120" aria-hidden="true"><path d="M30 14c9 0 13 8 13 17 0 6 9 9 12 22 3 14 2 40 1 67H4C3 93 2 67 5 53c3-13 12-16 12-22 0-9 4-17 13-17Z"/><g><circle cx="25" cy="31" r="1.9"/><circle cx="35" cy="31" r="1.9"/></g></svg>'; $('app').append(cueEl);
// This HUD survives the switch between the field and combat. Observe
// confirmed character totals so server snapshots and loot redraws never
// grant or display a second award.
let progress;
function experience(c){
  const track=$('xpTrack');
  if(!track||!c)return;
  const {id,lvl,xp}=c,prev=progress?.id===id?progress:null;
  if(prev&&prev.lvl===lvl&&prev.xp===xp)return;
  const bar=track.firstElementChild,fill=bar.firstElementChild,label=bar.lastElementChild;
  const cap=lvl>=60,need=cap?1:G.XP[lvl],ratio=cap?1:xp/need;
  const gain=track.lastElementChild;
  let earned=prev?xp-prev.xp:0;
  if(prev)for(let i=prev.lvl;i<lvl;i++)earned+=G.XP[i];
  const award=prev&&lvl>=prev.lvl&&earned>0&&!document.hidden;
  const motion=award&&!G.stage?.calm&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
  track.hidden=false;
  const text=value=>cap?'Level 60  ·  Max level':'Lv '+lvl+'   ✦   '+n(value)+' / '+n(need)+' XP';
  bar.setAttribute('aria-valuemax',need);
  bar.setAttribute('aria-valuenow',cap?1:xp);
  bar.setAttribute('aria-valuetext',text(xp));
  const from=progress?.display??0;
  const state=progress={id,lvl,xp,ratio,display:xp};
  fill.style.transform='scaleX('+ratio+')';
  label.textContent=text(xp);
  fill.getAnimations().forEach(a=>a.cancel());
  if(!award){
    gain.hidden=true;gain.textContent='';
    return;
  }
  gain.hidden=false;
  gain.textContent='+'+n(earned)+' XP';
  gain.getAnimations().forEach(a=>a.cancel());
  gain.animate([{opacity:0},{opacity:1,offset:.1},{opacity:1,offset:.72},
    {opacity:0,transform:motion?'translateY(-42px)':'none'}],{duration:1850,fill:'forwards'});
  if(!motion)return;
  const wrap=lvl!==prev.lvl&&!cap;
  const keys=[{transform:'scaleX('+prev.ratio+')'}];
  if(wrap)keys.push({transform:'scaleX(1)',offset:.43},{transform:'scaleX(0)',offset:.44});
  keys.push({transform:fill.style.transform});
  fill.animate(keys,{duration:wrap?900:560,easing:'ease-out'});
  if(cap)return;
  const start=performance.now(),base=wrap?0:from;
  function count(now){
    if(progress!==state)return;
    const t=Math.min(1,Math.max(0,(now-start-(wrap?230:0))/480));
    state.display=Math.round(base+(xp-base)*(1-(1-t)**3));
    label.textContent=text(state.display);
    if(t<1)requestAnimationFrame(count);
  }
  count(start);
}
U.live = () => {
  if(U.c?.fly&&!U.c.fly.drop&&$('jumpSite'))setText('jumpSite',U.jumpSite(U.c));
  experience(U.c);
  const c = U.c; if (!c || !U.dock()) return; const s = G.cur(c), t = c.trip, F = c.F, on = F && !F.over && c.ph && c.ph.k === 'fight', grp = c.act && c.act.t === 'inst', E = grp && c.E;
  if (E) { setBar('mehp', E.tank / E.tmax); setBar('meres', E.grp / E.gmax); setBar('foehp', E.hp / E.max); } else {
    const hp = Math.max(0,Math.ceil(on ? F.hp : c.hp ?? s.hp)), wait = c.ph?.end - c.t;
    setText('currentHP', n(hp)+' / '+n(s.hp));
    $('meres')?.parentElement.classList.toggle('cast',!!(on && F.cast));
    const state=on && (F.status ?? G.combatStatus(F));
    const tag=state && (globalThis.CombatNames?.pet?.[state] || ({owlform:'Moonfeather',n_4874:'Virtue',n_4875:'Authority'})[state] || state);
    setText('classState',tag ? tag[0].toUpperCase()+tag.slice(1) : (c.lvl<60?Math.floor(100*c.xp/G.XP[c.lvl]):100)+'%');
    setText('ability',on ? G.t(F.cast?.a?.n || F.lastAb || 'Auto attack') : '');
    const patrol = !on && t?.ahead && !t.party && G.road.mastery(c);
    const learning = patrol && !patrol.on;
    setText('enemyHP',learning ? (patrol.done === patrol.need ? 'Patrol unlocked' : 'Patrol · '+patrol.done+'/'+patrol.need+(patrol.need===3?' leaders':' quest')) : on ? n(Math.max(0, Math.ceil(F.m.hp)))+' / '+n(F.m.max)+(F.adds?.length ? ' · '+F.adds.length+' more' : '') : wait>0 ? U.dur(wait) : '');
    const bypass=t?.bypass&&Math.max(0,t.bypass.end-c.t);
    if(t?.bypass)setText('bypassTime',Math.ceil(bypass)+'s');
    setBar('nextMob',t?.bypass?1-bypass/6:learning ? patrol.done/patrol.need : wait>0 && c.ph.tot ? 1-wait/c.ph.tot : 0);
    setBar('mehp', hp / s.hp); setBar('meres', on && F.cast ? (F.t - F.cast.start) / (F.cast.end - F.cast.start) : s.res === 'mana' ? (on ? F.r : c.mp == null ? s.mana : c.mp) / s.mana : on ? F.r / 100 : s.res === 'energy' ? 1 : 0); if (F) setBar('foehp', F.m.hp / F.m.max); }
  { const q = t && !G.stage?.on && !U.fighting && !U.sheet && (on ? F.cue : t.cue), k = q ? q.side < 0 ? 'left' : 'right' : ''; if (k !== cueWas) { cueWas = k; cueEl.className = k && 'on ' + k; if (k) { cueEl.disabled = false; if (G.stage?.sound) Sound.play('rustle', q.side); try { navigator.vibrate?.(18); } catch {} } } }
  if (t && t.hunted) setText('hclock', U.clock(t.hunted.until - c.t)); if (t && t.phase === 'walk') { setBar('way', (c.t - t.from) / (t.end - t.from)); setText('wayt', U.dur(t.end - c.t)); } if (c.fly) { setBar('way', (c.t - c.fly.t0) / (c.fly.end - c.fly.t0)); setText('wayt', U.dur(c.fly.end - c.t)); } if (t && t.find) setBar('fbar', (c.t - t.find.t0) / (t.find.end - t.find.t0));
};
U.log = (c, k) => c.log.slice(-k).map(l => `<li class="${l.k}">${e(l.m)}${l.id ? ' ' + U.link(l.id) : ''}${l.g ? ' ' + U.money(l.g) : ''}</li>`).join('');
const thumbs = {}; const thumb = U.thumb = l => thumbs[l] || (thumbs[l] = G.scene(l));

// ---------- dungeons and raids ----------
const REQ = (c, d) => G.canEnter(c, d);
const drow = (c, d) => { const no = REQ(c, d), on = c.act && c.act.n === d.n; return `<div class="row ${on ? 'on' : ''}"><div class="m"><b>${e(d.n)}</b>${d.nw ? ' (new)' : ''}<small>${d.raid ? `${d.size} players` : `<b class="${U.con(c, Math.round((d.lo + d.hi) / 2))}">${d.lo} to ${d.hi}</b>`}, ${d.bosses.length} boss${d.bosses.length > 1 ? 'es' : ''}${d.raid ? `, ${d.bosses.filter(b => c.locks[b.n] === G.week(c.t * 1000)).length} down this week` : c.done[d.n] ? `, cleared ${c.done[d.n]}` : ''}</small></div>${U.btn('sheet', 'inst:' + d.n, on ? 'Inside' : 'Look', 'alt')}</div>`; };
U.views.dung = c => { const r = d => c.lvl >= d.lo && c.lvl <= d.hi + 4, now = G.DUNGEONS.filter(r), later = G.DUNGEONS.filter(d => !r(d)); return `<h2>Dungeons</h2><p class="lead">Five players, better loot than quests. Hirelings fill any places your friends don't.</p>${now.length ? `<div class="list">${now.map(d => drow(c, d)).join('')}</div>` : '<p class="note">The first dungeons open at level 13.</p>'}<details ${U.open.d ? 'open' : ''}><summary data-o="d">All other dungeons (${later.length})</summary>${U.open.d ? `<div class="list">${later.map(d => drow(c, d)).join('')}</div>` : ''}</details>`; };
U.views.raid = c => `<h2>Raids</h2><p class="lead">Level 60 only. Each boss can be killed once a week, and the week turns over on Tuesday morning, Pacific time.</p><div class="list">${G.RAIDS.map(d => drow(c, d)).join('')}</div>${c.lvl < 60 ? '' : `<p class="note">Your item level is ${G.cur(c).ilvl}. n_77 is the way in: level 60 dungeon blues get you there.</p>`}`;
U.sheets.inst = (c, v) => {
  const d = G.INST[v], no = REQ(c, d), role = G.spec(c).role, on = c.act && c.act.n === v, fr = friends(c, d), picked = fr.filter(f => (c.fr || []).includes(f.uid + f.id)), r = G.myRate(c), k = role === 'tank' ? 'ehp' : role === 'heal' ? 'hps' : 'dps', want = G.ref(k, Math.max(d.lo, Math.min(d.raid ? 60 : d.hi, c.lvl)));
  return U.head(e(d.n), `${d.raid ? `${d.size}-player raid` : `Level ${d.lo} to ${d.hi}`}, ${e(d.place)}`) + (on ? `<h3>Damage and healing</h3><div>${[...(c.pt || [])].sort((a, b) => b.dps + b.hps - a.dps - a.hps).slice(0, 10).map(p => { const mx = Math.max(...c.pt.map(x => x.dps + x.hps)); return `<div style="margin-bottom:4px">${U.bar((p.dps + p.hps) / mx, `${e(p.n)}${p.me ? ' (you)' : ''}, ${p.role === 'heal' ? 'healer' : p.role}`, n(p.role === 'heal' ? p.hps : p.dps), G.CLASSES[p.cls].col)}</div>`; }).join('')}</div>${U.btn('leave', '', 'Leave the group', 'alt')}` : `
  <p>You go as the <b>${role === 'heal' ? 'healer' : role === 'tank' ? 'tank' : 'damage dealer'}</b>. ${r[k] >= want ? 'You are strong enough to pull your weight.' : `You do about ${Math.round(r[k] / want * 100)}% of what this group expects.`}</p>
  ${fr.length ? `<h3>Bring other players</h3><p class="lead">They come along as their character was when they last played.</p><div class="chips">${fr.slice(0, 24).map(f => `<button type="button" data-a="invite" data-v="${e(f.uid + f.id)}" aria-pressed="${picked.includes(f)}">${e(f.n)}, ${f.lvl} ${f.role === 'heal' ? 'healer' : f.role}</button>`).join('')}</div>` : ''}
  ${d.raid ? '' : `<label class="tog"><input type="checkbox" id="loop" ${U.f.loop !== false ? 'checked' : ''}>Keep running it until I stop</label>`}
  ${no ? `<p class="note">${e(no)}.</p>` : ''}${door(c, v, d, no)}`) +
  `<h3>Bosses and loot</h3><div class="list">${d.bosses.map((b, i) => `<div class="row"><div class="m"><b>${e(b.n)}</b>${on && c.run && c.run.b > i ? ' <span class="good">down</span>' : ''}<small>${b.loot.map(l => { const u = G.upgrade(c, l); return U.link(l) + (u && u.pct > 1 ? ' <b class="good">upgrade</b>' : ''); }).join(', ')}</small></div></div>`).join('')}</div>`;
};
// You have to walk to the entrance: a dungeon is a place like any other
const door = (c, v, d, no) => { const p = G.road.doorOf(v), t = c.trip, there = t && t.at === p.i && t.phase !== 'walk'; return there ? U.btn('enter', v, d.raid ? 'Form the raid' : 'Form a group and go in', 'cta', no) : `<p class="lead">The way in is ${U.link(p.n) || e(p.n)}, in ${e(p.z)}. What you find inside is part of your haul, and a wipe does not end your one life.</p>${c.fly ? '' : t ? U.btn('gohere', p.i, G.road.route(c, t.at, p.i, 1) ? 'Go to the entrance' : 'No way there on foot from here', 'cta', no || !G.road.route(c, t.at, p.i, 1)) : U.btn('sheet', 'out:' + p.i, 'Set out for the entrance', 'cta', no)}`; };
const friends = (c, d) => N.armory.filter(f => f.uid !== N.uid && f.lvl >= d.lo).sort((a, b) => b.rate.il - a.rate.il);
U.acts.invite = (v, c) => { c.fr = c.fr || []; c.fr = c.fr.includes(v) ? c.fr.filter(x => x !== v) : [...c.fr, v].slice(-39); };
U.acts.enter = (v, c) => { const d = G.INST[v], f = friends(c, d).filter(f => (c.fr || []).includes(f.uid + f.id)).map(({n, cls, role, lvl, rate}) => ({n, cls, role, lvl, rate})); return U.order('enter', {n:v, loop:U.f.loop !== false && !d.raid, friends:f}).then(() => { U.close(); U.tab = 'adv'; U.sub.adv = 'now'; }); };

U.views.pvp = c => { const r = G.rankOf(c), RN = G.RANKS[c.f], on = c.act && c.act.t === 'bg', nx = G.RANKH[r], pv = r ? G.RANKH[r - 1] : 0; return `<h2>${r ? RN[r - 1] : 'No rank yet'}</h2>${r < 14 ? `<div>${U.bar((c.honor - pv) / (nx - pv), `Next: ${RN[r]}`, `${n(c.honor)} / ${n(nx)} Honor`)}</div>` : ''}<p class="lead">n_5455 Islands is a 10-player battleground, open from level 20. A win pays about 420 Honor at the cap and a loss about 170. Better gear wins more often.</p><div class="big"><div><b>${c.st.wins}</b>wins</div><div><b>${c.st.bg - c.st.wins}</b>losses</div><div><b>${c.st.duels || 0}</b>duels won</div></div><div class="btns">${on ? U.btn('stop', '', 'Leave the queue', 'alt') : U.btn('bg', '', 'Join the queue', '', c.lvl < 20)}${U.btn('soc', 'armory', 'Duel another player', 'alt')}</div>${c.lvl < 20 ? '<p class="note">Requires level 20.</p>' : ''}`; };
U.acts.bg = (v, c) => { if (c.trip || c.fly) throw Error('Get back to an inn first.'); G.setAct(c, {t:'bg'}); U.save(); }; U.acts.soc = v => { U.tab = 'soc'; U.sub.soc = v; };
U.views.log = c => `<h2>Log</h2>${U.trail(c)}<ul class="lg">${c.log.slice(-60).reverse().map(l => `<li class="${l.k}">${e(l.m)}${l.id ? ' ' + U.link(l.id) : ''}${l.g ? ' ' + U.money(l.g) : ''}</li>`).join('') || '<li>Nothing has happened yet.</li>'}</ul>`;
}
