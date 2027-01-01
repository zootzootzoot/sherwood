// Character tab: gear, bags, talents, abilities, Legacy. Also the item sheet and the main menu.
{
const G = globalThis.WI, U = G.ui, e = U.e, n = U.n, $ = id => document.getElementById(id);
const STN = {str:'Strength',agi:'Agility',sta:'Stamina',int:'Intellect',spi:'Spirit',armor:'Armor',ap:'Attack Power',sp:'Spell Power',heal:'Healing',mp5:'Mana per 5 sec',def:'Defense',crit:'% Critical Strike',hit:'% Hit',flathp:'Health',hpflat:'Health',wdmg:'Weapon Damage',dodge:'% Dodge',haste:'% Haste',block:'% Block',speed:'% Movement Speed'};
const fxText = fx => Object.entries(fx || {}).map(([k, v]) => { const s = STN[k] || k; return s[0] === '%' ? `+${v}${s}` : `+${n(v)} ${s}`; }).join(', ');
U.fxText = fxText;
const pct = x => x.toFixed(1) + '%';

const desktopGear=()=>!!U.desktop?.active;
U.acts.gearPair=key=>U.desktop.open(key);
const gearHeading=c=>`<div class="gearHeading"><div><h2>${U.nm(U.name(c))}</h2><small>Level ${c.lvl} · ${e(G.spec(c).n)} ${e(G.CLASSES[c.cls].n)}</small></div>${U.btn('gearPair','bags','Open bags','alt')}</div>`;
U.views.gear = c => {
  const s = G.cur(c), r = G.myRate(c), S = G.spec(c), role = S.role, icon = p => c.eq[p] ? U.ico(c.eq[p], 0, 0, 'worn').replace(`data-v="${e(c.eq[p])}"`, `data-v="${p}"`) : `<button type="button" class="ic none" data-a="sheet" data-v="slot:${p}" aria-label="${G.POSN[p]}, empty">${G.POSN[p].split(' ')[0]}</button>`;
  const slot = p => desktopGear() ? `<div class="gearSocket" data-gear-slot="${p}">${icon(p)}<span>${e(G.POSN[p])}</span></div>` : icon(p);
  const ups = Object.keys(c.bag).filter(id => { const u = G.upgrade(c, id); return u && u.can && u.pct > 1; });
  return `${desktopGear()?gearHeading(c):''}<div class="big"><div><b>${s.ilvl}</b>item level</div><div><b>${n(role === 'heal' ? r.hps : r.dps)}</b>${role === 'heal' ? 'healing' : 'damage'} a second</div><div><b>${n(s.hp)}</b>health</div></div>
  ${ups.length ? `<div class="note head"><div><b>${ups.length} upgrade${ups.length > 1 ? 's' : ''}</b> in your bags</div>${U.btn('upall', '', 'Equip')}</div>` : ''}
  <div class="doll"><div class="col">${['he','ne','sh','ba','ch','wr','ha'].map(slot).join('')}</div><div class="fig">${G.stage && G.stage.on ? '<canvas id="me3" role="img" aria-label="Your character"></canvas>' : `${U.thumb(U.lookOf(c))}<svg class="hero" viewBox="0 0 130 170" aria-hidden="true">${U.heroOf(c)}</svg>`}</div><div class="col">${['wa','le','fe','fi1','fi2','tr1','tr2'].map(slot).join('')}</div></div><div class="wpns">${['mh','oh','rg'].map(slot).join('')}</div>
  <button type="button" class="customize" data-a="customize" data-v="current">Customize appearance</button>
  <h3>Your ${S.n} build</h3><p class="lead">${role === 'tank' ? 'You tank in groups.' : role === 'heal' ? 'You heal in groups.' : 'You deal damage in groups.'} Items are compared by what this build wants.</p>${U.btn('sheet', 'spec', 'Change specialization', 'alt')}
  <div class="stats">${[['Strength', n(s.b.str)], ['Agility', n(s.b.agi)], ['Stamina', n(s.b.sta)], ['Intellect', n(s.b.int)], ['Spirit', n(s.b.spi)], ['Armor', n(s.armor)], [s.ranged ? 'Ranged Attack Power' : 'Attack Power', n(s.ap)], ['Spell Power', n(s.sp)], ['Healing Power', n(s.healp)], ['Critical strike', pct(s.crit)], ['Spell critical', pct(s.scrit)], ['Hit', '+' + pct(s.hit)], ['Haste', '+' + pct(s.haste)], ['Dodge', pct(s.dodge)], ['Parry', pct(s.parry)], ['Block', pct(s.block)], ...(s.mana ? [['Mana', n(s.mana)]] : []), ['Travel speed', '+' + Math.round(s.speed) + '%']].map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>
  <h3>Active effects</h3>${['food','elixir','flask'].filter(k => c.buff[k] && c.buff[k].until > c.t).map(k => `<p><b>${e(c.buff[k].n)}</b>, ${U.dur(c.buff[k].until - c.t)} left. ${fxText(G.CONS[c.buff[k].n].fx)}</p>`).join('') || (c.camp && c.camp.until > c.t ? '' : '<p class="lead">None. Food, elixirs and camps all help.</p>')}${c.camp && c.camp.until > c.t ? `<p><b>Camp</b>, ${U.dur(c.camp.until - c.t)} left. ${c.camp.obj.map(o => fxText(G.CAMPFX[o](c.lvl))).filter(Boolean).join(', ')}</p>` : ''}
  <h3>${e(G.RACES[c.race].n)} traits</h3><ul style="margin:0;padding-left:20px">${G.RACES[c.race].t.map(t => `<li>${e(t)}</li>`).join('')}</ul>`;
};
U.setLook = (c,body,appearance) => { c.body=body; c.appearance=appearance; U.save(1); };
U.acts.body = (v,c) => { c.body=v; U.save(1); };
U.after.gear = c => {
  const f = $('me3'), key = [f?.clientWidth,f?.clientHeight,c.id,c.race,c.body,c.cls,c.spec,...Object.values(G.look(c)),...G.POS.map(p=>c.eq[p])].join('|');
  if (f && f.dataset.on !== key && G.stage.portrait) { f.dataset.on = key; G.stage.look(U.c); G.stage.portrait(f);
  f.style.touchAction='pan-y'; f.style.cursor='grab'; f.title='Drag to turn';
  let x;
  f.onpointerdown=ev=>{ x=ev.clientX; f.setPointerCapture(ev.pointerId); };
  f.onpointermove=ev=>{ if(!f.hasPointerCapture(ev.pointerId)||x===ev.clientX)return; G.stage.portrait(f,(ev.clientX-x)*.025); x=ev.clientX; }; } };
U.acts.worn = p => U.show('worn', p); U.acts.item = id => U.show('item', id);
U.acts.upall = (v, c) => { let k = 0; for (let g = 0; g < 30; g++) { const id = Object.keys(c.bag).find(id => { const u = G.upgrade(c, id); return u && u.can && u.pct > 1; }); if (!id || !G.equip(c, id, G.upgrade(c, id).p)) break; k++; } U.toast(`Equipped ${k} item${k === 1 ? '' : 's'}`); U.save(); };

// one item, described
const desc = (it, id) => `${it.slot ? `<small>Item level ${it.il}${G.bindsOnPickup(it) ? ', binds when picked up' : ''}${it.req > 1 ? `, requires level ${it.req}` : ''}</small>` : ''}`;
const lines = it => { if (it.cons) { const o = it.cons; return `<p>${/food|elixir|flask/.test(o.kind) ? `${fxText(o.fx)} for ${U.dur(o.min * 60)}` : o.kind === 'potion' ? `Restores ${n(o.amt)} ${o.t === 'mp' ? 'Mana' : 'Health'}` : o.kind === 'bandage' ? `Heals ${n(o.amt)} Health` : o.kind === 'bag' ? `${o.slots}-slot bag` : o.kind === 'fire' ? `Holds ${o.slots} camp features` : o.kind === 'camp' ? `Camp feature: ${e(o.note || '')}. Needs ${o.p}` : o.kind === 'ench' ? `Enchants ${(G.SLOTN[o.slot] || (o.slot === 'wp' ? 'a melee weapon' : 'a ranged weapon')).toLowerCase()}: ${fxText(o.fx)}` : ''}.</p>`; }
  if (!it.slot) { const u = G.RECIPES.filter(r => r.re.some(x => x.n === it.n)); return u.length ? `<p class="lead">Used in ${u.slice(0, 6).map(r => e(r.n)).join(', ')}${u.length > 6 ? ` and ${u.length - 6} more` : ''}.</p>` : ''; }
  return `<div class="stats">${it.dps ? `<div><span>Damage</span><b>${it.min} to ${it.max}</b></div><div><span>Speed ${it.spd}</span><b>${it.dps} a second</b></div>` : ''}${Object.entries(it.st).map(([k, v]) => `<div><span>${(STN[k] || k).replace('% ', '')}</span><b>+${n(v) === '0' || v % 1 ? v : n(v)}${(STN[k] || '')[0] === '%' ? '%' : ''}</b></div>`).join('')}${it.bv ? `<div><span>Blocks</span><b>${it.bv}</b></div>` : ''}</div>${(it.fx || []).map(f => `<p>${e(f)}</p>`).join('')}${it.fx && it.id!==G.PARACHUTE ? '<p class="lead">Special effects don\'t work in combat yet.</p>' : ''}${it.est ? '<p class="lead">Forever hasn\'t revealed this item\'s stats yet, so these are estimates.</p>' : ''}${it.old ? '<p class="lead">We found no record of this item in Forever, so it no longer drops.</p>' : ''}`; };
U.lines = lines;
const cmp = (c, id, link = U.link) => { const it = G.item(id); if (!it.slot) return ''; if (!G.usable(c.cls, c.lvl, it)) return `<p class="note">${G.CLASSES[c.cls].n}s can't use this.</p>`; const u = G.upgrade(c, id); if (!u) return '';
  // An equipped ring can also fit an empty second slot. Only compare that
  // slot if there really is another copy to equip.
  if (c.eq[u.p] === id || (!c.bag[id] && Object.values(c.eq).includes(id))) {
    const record = (c.trip?.finds || c.last?.finds || []).slice().reverse().flatMap(d=>d.rows).find(r=>r.id===id && r.outcome==='Equipped');
    const prior = U.priorGear(record);
    return '<div class="note"><b class="good">Equipped</b>' + (prior.length ? ' · Replaced '+prior.map(x=>link(x.id)).join(' + ') : '') + (record ? '<small style="display:block">'+U.gearDiff(it,prior)+'</small>' : '') + '</div>';
  }
  const prior = G.gearComparison(c,it,u.p), p = Math.round(u.pct);
  const score = p > 0 ? '+'+p+'%' : p < 0 ? p+'%' : 'Unchanged';
  return `<div class="note"><b class="${p > 0 ? 'good' : p < 0 ? 'bad' : ''}">${prior.length ? score+' gear score' : 'New slot'}</b>${prior.length ? ' vs '+prior.map(x=>link(x.id)).join(' + ') : ''}<small style="display:block">${U.gearDiff(it,prior)}</small></div>`;
};
// Use the same comparison as inspection, with plain names in the non-interactive preview.
U.itemPreview = (c, id, slot) => {
  const it = G.item(id), count = G.count(c, id), enchant = slot && c.ench[slot];
  const compare = slot ? `<b class="good">Equipped · ${e(G.POSN[slot])}</b>` :
    cmp(c, id, other => e(G.item(other)?.n));
  const title = item => `<header><span class="ic q${item.q}">${G.icon(item)}</span>
    <div><strong class="q${item.q}">${e(item.n)}</strong><small>${e(item.kind || 'Item')}${item.slot ? ' · Item level '+item.il : ''}</small></div></header>`;
  const u = desktopGear() && !slot && it.slot && G.upgrade(c,id);
  const replaced = u && c.eq[u.p]!==id && (count || !Object.values(c.eq).includes(id)) ? G.gearComparison(c,it,u.p) : [];
  const incoming = `${title(it)}
    ${it.req > c.lvl ? '<b class="bad">Requires level '+it.req+'</b>' : ''}
    ${lines(it)}${enchant ? '<p class="good">'+e(enchant)+' · '+fxText(G.CONS[enchant].fx)+'</p>' : ''}`;
  const preview = replaced.length ? `<div class="gearCompare">
    <section><small>Preview · ${e(G.POSN[u.p])}</small>${incoming}</section>
    <section><small>Equipped</small>${replaced.map(old=>{
      const piece=G.item(old.id);
      return title(piece)+lines(piece)+(old.enchant?'<p class="good">'+e(old.enchant)+' · '+fxText(G.CONS[old.enchant].fx)+'</p>':'');
    }).join('')}</section></div>` : incoming;
  return `${preview}${compare}
    <footer><span>${count ? n(count)+' in bags' : ''}</span><span>Vendor ${U.money(it.v)}${count > 1 ? ' each' : ''}${desktopGear()&&count>1?' · '+U.money(count*it.v)+' total':''}</span></footer>`;
};
U.priorGear = row => row?.compare || (row?.old ? [{id:row.old}] : []);
U.gearDiff = (it, prior) => {
  const delta = {...it.st, dps:it.dps || 0, bv:it.bv || 0};
  for (const {id,enchant} of prior) {
    const old = G.item(id);
    if (!old) continue;
    for (const stats of [old.st, {dps:old.dps || 0,bv:old.bv || 0}, G.CONS[enchant]?.fx || {}]) {
      for (const [k,v] of Object.entries(stats)) delta[k] = (delta[k] || 0) - v;
    }
  }
  return Object.entries(delta).filter(([,v])=>Math.abs(v)>.05).map(([k,v])=>{
    const label = k==='dps' ? 'Weapon DPS' : k==='bv' ? 'Block Value' : STN[k] || k;
    return `<span class="${v > 0 ? 'good' : 'bad'}">${v > 0 ? '+' : '−'}${+Math.abs(v).toFixed(1)}${label.startsWith('%')?'':' '}${e(label)}</span>`;
  }).join(' · ');
};
U.canTrade = (c, id) => { const it = G.item(id); return it && !G.bound(c, it); };
U.sheets.item = (c, id) => {
  const it = G.item(id); if (!it) return U.head('Unknown item'); const q = G.count(c, id), o = it.cons, use = o && /food|elixir|flask|potion|bandage|bag/.test(o.kind), src = it.src && (G.INST[it.src] ? `Drops in ${it.src}` : `Made with ${it.src}`);
  return U.head(`<span class="q${it.q}">${e(it.n)}</span>`, `${it.kind}${q ? `, you have ${n(q)}` : ''}${src ? `. ${e(src)}` : ''}`, `<span class="ic q${it.q}">${G.icon(it)}</span>`) + desc(it, id) + lines(it) + cmp(c, id) +
  (q ? `<div class="btns">${it.slot && G.usable(c.cls, c.lvl, it) ? U.btn('equip', id, c.lvl < it.req ? `Requires level ${it.req}` : 'Equip', '', c.lvl < it.req) : ''}${use ? U.btn('use', id, o.kind === 'bag' ? 'Put on' : 'Use') : ''}${o && o.kind === 'ench' ? U.btn('enchant', id, 'Enchant what I wear') : ''}
  ${!c.trip && G.isGear(it) && G.loose(c, id) ? U.btn('give', id, 'Donate to garrison · record only', 'alt') : ''}${U.canTrade(c, id) && !c.trip ? U.btn('sellah', id, 'Sell to players', 'alt') : ''}${U.btn('vend', id, `Vendor one, ${U.money(it.v)}`, 'alt')}${q > 1 ? U.btn('vendall', id, `Vendor all, ${U.money(it.v * q)}`, 'alt') : ''}${it.slot && it.q >= 2 && c.prof.Enchanting ? U.btn('dis', id, 'Disenchant', 'alt') : ''}</div>
  ${o && /food|elixir|potion/.test(o.kind) ? `<label class="tog"><input type="checkbox" data-c="autouse" data-v="${e(id)}" ${c.set[o.kind] === id ? 'checked' : ''}>${o.kind === 'potion' ? 'Drink one automatically when I am about to die' : 'Keep this active automatically'}</label>` : ''}` : it.mat || o || U.canTrade(c, id) ? U.btn('market', id, 'Find it on the auction house', 'alt') : '');
};
U.sheets.worn = (c, p) => { const id = c.eq[p]; if (!id) return U.sheets.slot(c, p); const it = G.item(id), en = c.ench[p]; const sc = Object.keys(c.bag).filter(x => G.CONS[x] && G.CONS[x].kind === 'ench' && ((o, it) => o.slot === 'wp' ? p === 'mh' && it.mel : o.slot === 'rg' ? p === 'rg' && it.wt !== 'wand' : o.slot === 'sd' ? it.slot === 'sd' : o.slot === p)(G.CONS[x], it)); return U.head(`<span class="q${it.q}">${e(it.n)}</span>`, `Worn: ${G.POSN[p].toLowerCase()}, ${it.kind.toLowerCase()}`, `<span class="ic q${it.q}">${G.icon(it)}</span>`) + desc(it) + lines(it) + (en ? `<p class="good"><b>${e(en)}</b>: ${fxText(G.CONS[en].fx)}</p>` : '') + (sc.length ? `<div class="btns">${sc.map(x => U.btn('ench1', p + ':' + x, e(x), 'alt')).join('')}</div>` : '') + alts(c, p) + `<div class="btns">${U.btn('unequip', p, 'Take off', 'alt')}</div>`; };
const fits = (c, p) => Object.keys(c.bag).filter(id => { const it = G.item(id); if (!G.isGear(it) || !G.usable(c.cls, c.lvl, it)) return false; const b = p.replace(/\d/, ''); return p === 'mh' ? it.mel : p === 'oh' ? it.slot === 'sd' || it.slot === 'of' || (it.mel && !it.two && G.canDW(c)) : p === 'rg' ? it.dps && !it.mel : it.slot === b; }).sort((a, b) => G.score(c, G.item(b)) - G.score(c, G.item(a)));
const alts = (c, p) => { const f = fits(c, p); return f.length ? `<h3>In your bags</h3><div class="list">${f.map(id => { const it = G.item(id); return `<div class="row">${U.ico(id)}<div class="m">${U.link(id)}<small>Item level ${it.il}</small></div>${U.btn('equipto', p + ':' + id, 'Equip', 'alt', c.lvl < it.req)}</div>`; }).join('')}</div>` : ''; };
U.sheets.slot = (c, p) => U.head(G.POSN[p], 'Nothing equipped') + (alts(c, p) || '<p>Nothing in your bags fits here. Quests, dungeons, crafting and the auction house all have some.</p>');
Object.assign(U.acts, {
  equip:(id, c) => { if (G.equip(c, id)) U.close(); U.save(); }, equipto:(v, c) => { const i = v.indexOf(':'); if (G.equip(c, v.slice(i + 1), v.slice(0, i))) U.close(); U.save(); }, unequip:(p, c) => { G.unequip(c, p); U.close(); },
  use:(id, c) => { const m = G.use(c, id); if (m) throw Error(m); U.toast(`Used ${id}`); if (!c.bag[id]) U.close(); U.save(); }, ench1:(v, c) => { const i = v.indexOf(':'); G.enchant(c, v.slice(i + 1), v.slice(0, i)); U.save(); },
  enchant:(id, c) => { const p = G.POS.find(p => c.eq[p] && c.ench[p] !== id && G.enchant(c, id, p)); if (!p) throw Error('Nothing you wear can take this.'); U.toast(`Enchanted your ${G.POSN[p].toLowerCase()}`); U.close(); U.save(); },
  vend:(id, c) => { const it = G.item(id); if (G.take(c, id, 1)) c.gold += it.v; if (!c.bag[id]) U.close(); }, vendall:(id, c) => { const it = G.item(id), q = G.count(c, id); if (G.take(c, id, q)) c.gold += it.v * q; U.close(); U.save(); },
  dis:(id, c) => { if (!G.take(c, id, 1)) return; const [m, k] = G.disenchant(G.item(id)); G.give(c, m, k, 1); G.skillUp(c, 'Enchanting', 1); U.toast(`${k} ${m}`); if (!c.bag[id]) U.close(); U.save(); },
  autouse:(on, c, el) => { const id = el.dataset.v; c.set[G.CONS[id].kind] = on ? id : ''; }, market:id => { U.tab = 'mkt'; U.sub.mkt = 'browse'; U.show('book', id); }, sellah:id => { U.f.side = 'sell'; U.show('post', id); },
});

// These pockets follow the hero across the inn/expedition bag swap.
const kitArt={
  Hearthstone:'<path fill="#94aabc" d="M5 27 7 12 18 4 32 8 37 23 30 35 13 36Z"/><path stroke="#d0faff" stroke-width="3" fill="none" d="M27 31Q9 34 11 19C13 7 30 10 29 20S15 28 18 19L22 18"/>',
  Mining:'<path stroke="#cf9858" stroke-width="5" d="m6 36 23-27"/><path fill="#d1dde4" d="M6 5Q32 2 36 31L24 17 19 17 18 12Z"/>',
  Skinning:'<path stroke="#b77d46" stroke-width="6" d="m7 35 11-13"/><path fill="#c8d9e7" d="M14 21 35 4Q34 21 21 26Z"/><path stroke="#f4cc74" stroke-width="3" d="m10 17 15 12"/>'
};
U.acts.carryTool=(v,c)=>{
  const [p,action]=v.split(':'),why=G.packTool(c,p,action==='pack');
  if(why)throw Error(why);
  U.save();
};
U.acts.useStone=async()=>{
  await U.order('bank',{how:'hearth'});
  U.close();U.tab='adv';U.sub.adv='now';U.stage();
};
const pockets=c=>{
  const inn=G.road.parked(c),wait=c.hearth>c.t;
  return '<h3>Travel kit</h3><div class="list">'+Object.keys(kitArt).map(p=>{
    const stone=p==='Hearthstone',name=G.tools[p]||p,packed=c.kit?.[name]===1;
    if(stone?!packed:!c.prof[p])return '';
    const note=stone?wait?'Recharges in '+U.dur(c.hearth-c.t):c.trip?'Return to '+G.t(U.at(c.trip.base).n):'Ready for your next trip':
      packed?p+' · Packed':p+' · At the inn';
    const action=stone?c.trip&&!c.trip.party?U.btn('useStone','','Use','alt',wait||!!c.trip.prize||!!c.trip.hunted):'':
      inn?U.btn('carryTool',p+':'+(packed?'store':'pack'),packed?'Store':'Pack','alt'):'';
    return `<div class="row" data-kit="${p}"><span class="ic"><svg viewBox="0 0 40 40" aria-hidden="true">${kitArt[p]}</svg></span><div class="m"><b>${stone?'n_5821':name}</b><small>${e(note)}</small></div>${action}</div>`;
  }).join('')+'</div>';
};
// Reuse the item and equipment commands. Filtering affects only the current
// view, never what is sold, bound, worn or packed for the next expedition.
const desktopInventory=(c,ids,upgrades,used,capacity)=>{
  const category=U.f.bagCategory||'all', sort=U.f.bagSort||'quality';
  const groups=[['all','All'],['gear','Gear'],['supplies','Supplies'],['mats','Materials'],['up','Upgrades']];
  const matches=(id,it)=>category==='all'||category==='up'&&upgrades.includes(id)||
    category==='gear'&&it.slot||category==='mats'&&it.mat||category==='supplies'&&it.cons;
  const items=ids.map(id=>({id,it:G.item(id)})).filter(({id,it})=>matches(id,it));
  items.sort((a,b)=>sort==='name'?G.t(a.it.n).localeCompare(G.t(b.it.n)):
    sort==='value'?b.it.v*c.bag[b.id]-a.it.v*c.bag[a.id]:
    b.it.q-a.it.q||(b.it.il||b.it.v)-(a.it.il||a.it.v));
  return `<div class="gearHeading"><div><h2>${c.trip?'Expedition pack':'Your chest'}</h2><small>${c.trip?'Stored items stay at the inn':'Materials take no room'}</small></div>${U.btn('gearPair','gear','Open gear','alt')}</div>
    ${U.bar(used/capacity,used>=capacity?'Full':'Bag space',used+' / '+capacity)}
    <div class="bagTools"><input type="search" id="gearSearch" aria-label="Find item" placeholder="Search by name or type" value="${e(U.f.gearSearch||'')}">
    <select aria-label="Sort items" data-c="bagSort">${[['quality','Quality'],['name','Name'],['value','Stack value']].map(([key,label])=>`<option value="${key}" ${sort===key?'selected':''}>${label}</option>`).join('')}</select></div>
    ${U.chips('set','bagCategory:'+category,groups.map(([key,label])=>['bagCategory:'+key,label]))}
    <div class="gearGrid"><div class="bags">${items.map(({id,it})=>{
      const search=[G.t(it.n),it.kind,it.slot&&G.SLOTN[it.slot],it.cons?.kind].filter(Boolean).join(' ');
      const icon=U.ico(id,c.bag[id],upgrades.includes(id));
      return icon.replace('<button ',`<button data-gear-name="${e(search)}" draggable="${!!it.slot&&it.req<=c.lvl&&G.usable(c.cls,c.lvl,it)}" `);
    }).join('')}</div><small class="bagEmpty">No matching items</small></div>
    <small class="gearHint">Hover or focus to compare. Click to inspect, or drag gear to a highlighted slot.</small>`;
};
U.acts.bagSort=(value,c,el)=>{
  U.f.bagSort=value;
  // A focused input normally defers window updates. Restore keyboard focus
  // after painting the new order so the chosen sort takes effect immediately.
  if(el===document.activeElement){
    el.blur();U.paint(1);
    document.querySelector('.bagTools select')?.focus({preventScroll:true});
  }
};
function filterInventory(box){
  const query=box.value.trim().toLowerCase();
  for(const item of box.closest('.bagTools').parentElement.querySelectorAll('[data-gear-name]')){
    item.hidden=!!query&&!item.dataset.gearName.toLowerCase().includes(query);
  }
}
U.after.bags=()=>{const box=$('gearSearch');if(box)filterInventory(box);};
document.addEventListener('input',ev=>{if(ev.target.id==='gearSearch')filterInventory(ev.target);});

let dragging;
function clearDrag(){
  dragging=null;
  for(const node of document.querySelectorAll('.gearSocket.canWear'))node.classList.remove('canWear','over');
}
document.addEventListener('dragstart',ev=>{
  const source=ev.target.closest('[data-gear-name][draggable=true]');
  if(!source||U.sheet||U.fighting||!desktopGear())return;
  const c=U.c,id=source.dataset.v;
  const slots=[...document.querySelectorAll('.gearSocket')].filter(el=>fits(c,el.dataset.gearSlot).includes(id));
  if(!slots.length){ev.preventDefault();return;}
  dragging={owner:c.id,id};
  for(const el of slots)el.classList.add('canWear');
  ev.dataTransfer.effectAllowed='move';
  ev.dataTransfer.setData('application/x-sherwood-gear',id);
});
document.addEventListener('dragover',ev=>{
  if(!dragging)return;
  const target=ev.target.closest('.gearSocket.canWear');
  for(const el of document.querySelectorAll('.gearSocket.canWear'))el.classList.toggle('over',el===target);
  if(target){ev.preventDefault();ev.dataTransfer.dropEffect='move';}
});
document.addEventListener('dragend',clearDrag);
window.addEventListener('blur',clearDrag);
document.addEventListener('drop',async ev=>{
  if(!dragging)return;
  const {owner,id}=dragging,slot=ev.target.closest('.gearSocket.canWear')?.dataset.gearSlot;
  ev.preventDefault();clearDrag();
  const c=U.c;
  if(!slot||U.sheet||U.fighting||!desktopGear()||owner!==c?.id||!fits(c,slot).includes(id)||G.item(id).req>c.lvl)return;
  try{await U.acts.equipto(slot+':'+id,c);U.paint(1);}
  catch(error){U.toast(error.message||'Could not equip that item.');}
});
U.views.bags = c => {
  const ids = Object.keys(c.bag), g = [['Gear', id => G.item(id).slot], ['Consumables', id => G.item(id).cons], ['Materials', id => G.item(id).mat]], junk = sale(c);
  const used = G.used(c), capacity = G.slots(c), full = used >= capacity;
  const upgrades = ids.filter(id => { const u = G.upgrade(c,id); return u?.can && u.pct > 1; });
  const desktop=desktopGear();
  return `${desktop?desktopInventory(c,ids,upgrades,used,capacity):`<div class="head"><div><h2>${c.trip ? 'What you carry' : 'Your chest'}</h2><small><b class="${full?'bad':''}">${used} of ${capacity} slots used${full?' · Full':''}.</b> ${c.trip ? 'The rest of your things are safe at the inn' : 'Materials take no room'}.</small></div></div>`}
  ${full ? '<p class="note">New gear that won’t fit is sold automatically. Equip or sell spare gear to free up space.</p>' : ''}
  ${upgrades.length ? '<div class="note head"><div><b class="good">'+upgrades.length+' upgrade'+(upgrades.length===1?'':'s')+'</b> ready to equip</div>'+U.btn('upall','','Equip best')+'</div>' : ''}
  ${pockets(c)}
  ${U.autoEquip(c)}
  <label>When I loot gear that isn't an upgrade<select id="lootrule" data-c="lootrule">${[['keep','Keep it to sell to players'],['vendor','Vendor greens straight away'],...(c.prof.Enchanting ? [['de','Disenchant greens and blues']] : [])].map(([v, l]) => `<option value="${v}" ${c.set.loot === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
  ${junk.count && !(G.online && (c.trip || c.fly)) ? U.btn('sheet','sale', `Review sale · ${junk.count} piece${junk.count===1?'':'s'} · ${U.money(junk.gold)}`, 'alt') : ''}
  ${desktop?'':g.map(([t, f]) => { const l = ids.filter(f).sort((a, b) => G.item(b).q - G.item(a).q || (G.item(b).il || G.item(b).v) - (G.item(a).il || G.item(a).v)); return l.length ? `<h3>${t}</h3><div class="bags">${l.map(id => U.ico(id, c.bag[id], upgrades.includes(id))).join('')}</div>` : ''; }).join('') || '<p>Empty. Go and hit something.</p>'}`;
};
// Match the vendor's eligibility rules and show the quantities actually sold.
const sale = c => {
  const rows = [];
  let count = 0, gold = 0;
  for (const id of Object.keys(c.bag)) {
    const it = G.item(id), qty = G.loose(c, id);
    if (!qty || !it.slot || it.q > 2 || G.upgrade(c,id)?.pct > 1) continue;
    rows.push({id, qty, price:qty * it.v});
    count += qty;
    gold += qty * it.v;
  }
  return {rows, count, gold};
};
U.sheets.sale = c => {
  const {rows, count, gold} = sale(c);
  return U.head('Review sale','Gear of uncommon quality or lower with no more than a 1% improvement for your build.') +
    (count ? `<div class="list">${rows.map(({id,qty,price}) =>
      `<div class="row">${U.ico(id,qty)}<div class="m">${U.link(id)} × ${qty}</div>${U.money(price)}</div>`).join('')}</div>
      <p>Sold items can’t be bought back.</p>` +
      U.btn('confirmSale',JSON.stringify(rows),`Sell ${count} piece${count===1?'':'s'} for ${U.money(gold)}`) : '<p>No spare gear to sell.</p>') +
    U.btn('close','','Keep everything','alt');
};
U.acts.confirmSale = async (snapshot,c) => {
  if (snapshot !== JSON.stringify(sale(c).rows)) return U.toast('Your gear changed. Review the updated list.');
  const current = U.sheet;
  await U.acts.junk('', c);
  if (current === U.sheet) U.close();
};
U.acts.junk = (v, c) => {
  const {rows,count,gold} = sale(c);
  for (const {id,qty} of rows) G.take(c,id,qty);
  c.gold += gold;
  U.toast(`Sold ${count} piece${count===1?'':'s'}`);
  U.save();
};
U.acts.lootrule = (v, c) => c.set.loot = v;

// ---------- talents ----------
const fee = c => Math.min(50, c.respec ? c.respec * 5 : 1) * 1e4 * (c.lvl < 20 ? 0 : 1);
U.views.tal = c => {
  const T = G.TREES[c.cls], left = G.talPoints(c) - G.talSpent(c), i = +(U.f.tree ?? (c.cls === 'druid' ? [0, 1, 1, 2][c.spec] : c.spec)), t = T[i], rows = [...new Set(t.t.map(x => x.row))].sort((a, b) => a - b), sp = G.treeSpent(c, i);
  return `<div class="head"><div><h2>${left ? `${left} talent point${left > 1 ? 's' : ''} to spend` : 'Talents'}</h2><small>${T.map((x, j) => G.treeSpent(c, j)).join(' / ')}${c.lvl < 10 ? '. Points start at level 10' : ''}</small></div></div>
  <label class="tog"><input type="checkbox" data-c="autotal" ${c.set.autotal !== 0 ? 'checked' : ''}>Spend points for me as I level</label>${c.dual ? U.btn('dualsw', '', `Switch to ${c.ts ? 'first' : 'second'} talent set`, 'alt') : ''}
  ${U.chips('set', 'tree:' + i, T.map((x, j) => ['tree:' + j, `${x.n} ${G.treeSpent(c, j)}`]))}
  <div>${rows.map(r => `<div class="tier"><span>${(r - 1) * 5}</span><div>${t.t.filter(x => x.row === r).map(x => { const k = c.tal[c.ts][x.n] || 0; return `<button type="button" class="tal ${k ? 'got' : G.canTalent(c, i, x) ? 'can' : 'no'}" data-a="sheet" data-v="tal:${i}:${e(x.n)}">${e(x.n)}<em>${k} of ${x.max}</em></button>`; }).join('')}</div></div>`).join('')}</div>
  <div class="btns">${left ? U.btn('autot', '', 'Spend the rest for me') : ''}${G.talSpent(c) ? U.btn('respec', '', `Reset talents${fee(c) ? ', ' + U.money(fee(c)) : ', free below level 20'}`, 'alt', c.gold < fee(c)) : ''}</div>`;
};
U.sheets.tal = (c, v) => { const i = +v[0], x = G.TREES[c.cls][i].t.find(x => x.n === v.slice(2)), k = c.tal[c.ts][x.n] || 0, ok = G.canTalent(c, i, x); return U.head(e(x.n), `${G.TREES[c.cls][i].n}, ${k} of ${x.max} points`) + (G.utilityTalents[x.n]
  ? `<p><b>Automatic hunts</b> ${e(G.utilityTalents[x.n][1])}</p><p><b>Real-time fights</b> ${e(G.utilityTalents[x.n][2])}</p>${x.max>1?'<small>Values shown at full rank.</small>':''}`
  : `<p>${e(x.d)}${x.max > 1 ? ' (at full points)' : ''}</p>`) + `${k < x.max ? U.btn('talent', v, 'Add a point', '', !ok) : ''}${!ok && k < x.max ? `<p class="lead">${G.talSpent(c) >= G.talPoints(c) ? 'No points left.' : `Needs ${(x.row - 1) * 5} points in this tree.`}</p>` : ''}`; };
const doRespec = c => { const f = G.talSpent(c) ? fee(c) : 0; if (c.gold < f) throw Error('You cannot afford the reset.'); c.gold -= f; if (f) c.respec = (c.respec || 0) + 1; c.tal[c.ts] = {}; c._d = 1; };
Object.assign(U.acts, {
  talent:(v, c) => { const i = +v[0], x = G.TREES[c.cls][i].t.find(x => x.n === v.slice(2)); if (G.canTalent(c, i, x)) { c.tal[c.ts][x.n] = (c.tal[c.ts][x.n] || 0) + 1; c._d = 1; } }, autot:(v, c) => { G.autoTalents(c); c._d = 1; U.save(); }, autotal:(v, c) => { c.set.autotal = v ? 1 : 0; if (v) { G.autoTalents(c); c._d = 1; } },
  respec:(v, c) => { doRespec(c); c.set.autotal = 0; U.save(); }, dualsw:(v, c) => { c.specs = c.specs || [c.spec, c.spec]; c.specs[c.ts] = c.spec; c.ts = c.ts ? 0 : 1; c.spec = c.specs[c.ts]; delete U.f.tree; c._d = 1; if (c.set.autotal !== 0) G.autoTalents(c); U.save(); },
  spec:(v, c) => { if (+v !== c.spec) { doRespec(c); c.spec = +v; delete U.f.tree; G.autoTalents(c); if (c.act) G.setAct(c, null); U.toast(`You are now ${G.spec(c).n}`); } U.close(); U.save(); },
});
U.sheets.spec = c => U.head('Specialization', G.talSpent(c) && fee(c) ? `Changing resets your talents for ${U.money(fee(c))}` : 'Changing resets your talents, free for now') + `<div class="list">${G.SPECS[c.cls].map((s, i) => `<div class="row ${i === c.spec ? 'on' : ''}"><div class="m"><b>${s.n}</b><small>${s.role === 'tank' ? 'Tank' : s.role === 'heal' ? 'Healer' : 'Damage'}${s.form && s.form > c.lvl ? `, form at level ${s.form}` : ''}</small></div>${i === c.spec ? '<b>Current</b>' : U.btn('spec', i, 'Choose', 'alt', G.talSpent(c) && c.gold < fee(c))}</div>`).join('')}</div>`;

// ---------- how you fight creatures: a priority list ----------
U.views.rot = c => { const R = G.rotation(c); return `<p class="lead">Against creatures you use the first ability in this list that is ready. Put big cooldowns at the top and fillers at the bottom.</p><div class="list">${R.map(({n:k, on}, i) => { const label = k === 'n_4910' ? 'Weapon poison' : k, a = G.ABIL[c.cls][k], kn = a && G.knows(c, a), [v, m] = a ? G.abilityRank(a, c.lvl) : [0, 0], l1 = a ? +a.r.split(':')[0] : 0; return `<div class="row"><input type="checkbox" aria-label="Use ${e(label)}" style="width:24px;height:24px;flex:none;accent-color:var(--act)" data-c="rotuse" data-v="${i}" ${on ? 'checked' : ''}><div class="m"><b>${e(label)}</b><small>${kn ? [v ? `${n(v)} ${a.k === 'h' ? 'healing' : a.k === 'b' ? 'power' : 'damage'}` : '', m ? `${m} ${c.cls === 'druid' && a.form ? 'cost' : G.CLASSES[c.cls].res}` : '', a.cd ? `${a.cd >= 60 ? a.cd / 60 + ' min' : a.cd + ' sec'} cooldown` : ''].filter(Boolean).join(', ') || 'Ready' : a && a.tal && c.lvl >= l1 ? 'Needs its talent' : `Learned at level ${l1}`}</small></div><button type="button" class="arr" data-a="rotup" data-v="${i}" aria-label="Move ${e(label)} up" ${i ? '' : 'disabled'}>▲</button><button type="button" class="arr" data-a="rotup" data-v="${i + 1}" aria-label="Move ${e(label)} down" ${i < R.length - 1 ? '' : 'disabled'}>▼</button></div>`; }).join('')}</div>${c.rot[c.cls + c.spec] ? U.btn('rotdef', '', 'Back to the default order', 'alt') : ''}`; };
Object.assign(U.acts, { rotup:(v, c) => { const R = G.rotation(c), i = +v; [R[i - 1], R[i]] = [R[i], R[i - 1]]; c.rot[c.cls + c.spec] = R; c._d = 1; }, rotuse:(on, c, el) => { const R = G.rotation(c); R[+el.dataset.v].on = on ? 1 : 0; c.rot[c.cls + c.spec] = R; c._d = 1; }, rotdef:(v, c) => { delete c.rot[c.cls + c.spec]; c._d = 1; } });

// ---------- Legacy ----------
U.views.leg = c => {
  const A = G.acct, P = Math.min(16, G.legPoints(A)), left = P - G.perkSpent(c), t = U.f.lt || 'Professions', g = [...new Set(G.CHALLENGES.map(x => x.g))];
  return `<h2>${left > 0 ? `${left} Legacy point${left > 1 ? 's' : ''} to spend` : 'Legacy'}</h2><p class="lead">Challenges count for all your characters. Each character spends the points its own way, up to 16. You have finished ${G.legPoints(A)} of ${G.CHALLENGES.length} challenges.</p>
  ${U.chips('set', 'lt:' + t, ['Professions','Adventure','Resourcefulness'].map(x => ['lt:' + x, x]))}
  <div class="list">${G.PERKS.filter(p => p.tree === t).map(p => { const k = c.perks[p.n] || 0; return `<div class="row"><div class="m"><b>${e(p.n)}</b> ${k} of ${p.max}<small>${e(p.d)}${p.gate && !k ? `. Needs ${p.gate} points in ${t}${p.req ? ' and ' + p.req : ''}` : ''}</small></div>${k < p.max ? U.btn('perk', p.n, 'Add', 'alt', !G.canPerk(A, c, p)) : '<b class="good">Full</b>'}</div>`; }).join('')}</div>${G.perkSpent(c) ? U.btn('perk0', '', 'Reset perks', 'alt') : ''}
  <h3>Challenges</h3>${g.map(x => { const l = G.CHALLENGES.filter(h => h.g === x), d = l.filter(h => A.leg[h.id]).length; return `<details ${U.open['g' + x] ? 'open' : ''}><summary data-o="g${x}">${x}, ${d} of ${l.length}</summary><div class="list">${l.map(h => `<div class="row" style="min-height:44px"><div class="m">${e(h.n)}</div>${A.leg[h.id] ? '<b class="good">Done</b>' : ''}</div>`).join('')}</div></details>`; }).join('')}`;
};
U.acts.perk = (v, c) => { const p = G.PERKS.find(p => p.n === v); if (G.canPerk(G.acct, c, p)) { c.perks[v] = (c.perks[v] || 0) + 1; c._d = 1; if (v === 'n_5404' && c.set.autotal !== 0) G.autoTalents(c); U.save(); } };
U.acts.perk0 = (v, c) => { c.perks = {}; if (G.talSpent(c) > G.talPoints(c)) c.tal[c.ts] = {}; c._d = 1; };

// ---------- menu ----------
U.sheets.menu = c => U.head('Your characters', 'One expedition at a time. Master a protected route to take another hero on patrol. Those who stay can keep crafting.') + U.settingsButton + `<div class="list">${G.acct.chars.map(x => `<div class="row ${x === c ? 'on' : ''}"><span class="ring" style="--p:${x.lvl < 60 ? Math.round(x.xp / G.XP[x.lvl] * 100) : 100};--q:0">${x.lvl}</span><div class="m"><b>${U.nm(U.name(x))}</b><small>${G.CLASSES[x.cls].n} · ${G.road.deployed(x)?'On patrol':e(G.t(U.at(x.trip ? x.trip.at : x.at || 0).n))}${x.life && x.life.on ? ', on one life' : ''}${x.job ? G.road.parked(x)?', busy crafting':', workshop paused' : ''}</small></div>${x === c ? '<b>Playing</b>' : U.btn('swap', x.id, 'Play', 'alt', !!(c.trip || c.fly))}</div>`).join('')}</div>${c.trip || c.fly ? '<p class="lead">Get back to an inn to change characters.</p>' : ''}
  <div class="btns">${G.acct.chars.length < G.road.slots(G.acct) ? U.btn('newchar', '', 'New character', '', !!(c.trip || c.fly)) : G.road.slots(G.acct)===1&&G.road.earnedSeat(c)?U.btn('enlist','','Open earned slot','',!!c.act):G.road.slots(G.acct) < 3 ? U.btn('slot', '', `Room for one more, ${U.money(G.ROAD.slots[G.road.slots(G.acct)])}`, '', c.gold < G.ROAD.slots[G.road.slots(G.acct)] || !!c.trip) : ''}${G.stage && (window.AudioContext || window.webkitAudioContext) ? `<label class="tog"><input type="checkbox" data-c="sound" ${G.stage.sound ? 'checked' : ''}>Sound</label>` : ''}${U.btn('sheet', 'del', 'Delete this character', 'alt', !!c.trip?.party?.mate)}</div>
  <h3>Your save</h3><p class="lead">${G.net.state === 'online' ? 'Saved to your account every minute, so you can carry on from any device.' : G.net.state === 'connecting' ? 'Connecting…' : 'Saved in this browser only.'}</p><div class="btns">${U.btn('exp', '', 'Copy a backup', 'alt')}${U.btn('sheet', 'imp', 'Load a backup', 'alt')}</div>
  <h3>About</h3><p class="lead">Sherwood Idle is a fan-made parody of a certain very large online game. It is not made or endorsed by Blizzard Entertainment. Fighting moves by Kay Lousberg (KayKit, CC0). The other pictures and all sounds were made for this game.</p>`;
U.sheets.del = c => U.head(`Delete ${U.nm(U.name(c))}?`) + `<p>This level ${c.lvl} ${G.CLASSES[c.cls].n}, everything it carries and its gold are gone for good. Type the first name to confirm.</p><input type="text" id="delname" aria-label="First name" autocomplete="off" value="${e(U.f.delname || '')}"><div class="btns">${U.btn('delchar', '', 'Delete forever', 'red')}${U.btn('sheet', 'menu', 'Keep', 'alt')}</div>`;
U.sheets.imp = () => U.head('Load a backup') + `<p>Paste the backup text. It replaces every character you have now.</p><textarea id="imptext" rows="5" aria-label="Backup text"></textarea><div class="btns">${U.btn('impgo', '', 'Replace my save', 'red')}${U.btn('sheet', 'menu', 'Cancel', 'alt')}</div>`;
}
