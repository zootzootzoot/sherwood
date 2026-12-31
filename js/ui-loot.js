// Read-only encounter window. Awards happen exactly once, in the simulation.
{
const G = globalThis.WI, U = G.ui, e = U.e, X = G.road;
const popup = document.getElementById('loot');
const quality = ['Poor','Common','Uncommon','Rare','Epic','Legendary'];
const emblem = k => {
  const i = G.RELICS[k].art;
  return `<span class="ic q4"><span class="sprite relic" style="background-position:${i%2*100}% ${i>=2?100:0}%"></span></span>`;
};
const relicRow = (k, caption) => `<button class="dropRow q4" data-a="sheet" data-v="relics:${k}">${emblem(k)}<span>${G.RELICS[k].n}<small>${caption}</small></span></button>`;
const itemRow = r => {
  const it = G.item(r.id);
  if (!it) return '';
  const up = upgrade(r);
  const prior = U.priorGear(r);
  const gain = up ? `<small><strong>↑ ${e(r.outcome)} · ${typeof r.up === 'number' ? '+'+r.up+'% gear score' : e(r.up)}</strong></small>` : '';
  const stats = up && (r.compare || r.old || r.up==='New slot') ? U.gearDiff(it,prior) : '';
  const swap = up && prior.length ? `<small>${r.outcome==='Equipped'?'Replaced':'Compared with'} ${prior.map(x=>e(G.item(x.id)?.n || x.id)+(x.id===r.old && r.oldSold?' (sold)':'')).join(' + ')}${prior.some(x=>x.enchant)?' including enchants':''}</small>` : '';
  const note = [r.source, !up && (r.outcome || (it.g==='meat' ? 'Bait or cooking' : it.kind)), it.slot && !r.lost && it.q >= 2 && quality[it.q]].filter(Boolean).map(e).join(' · ');
  return `<button class="dropRow${r.source==='Patrol commission'||r.source==='Quest reward'?' questPrize':''} q${it.q}${r.lost?' passed':up?' upgrade':''}" data-a="item" data-v="${e(r.id)}">
    <span class="ic q${it.q}">${G.icon(it)}${r.n>1?'<em>'+U.n(r.n)+'</em>':''}</span>
    <span>${e(it.n)}<small>${note}</small>${gain}${stats?`<small class="gearStats">${stats}</small>`:''}${swap}</span>
  </button>`;
};
const upgrade = r => !!r.up && !r.outcome?.startsWith('Sold');
const contents = (d,history=false) => `
  ${d.pack ? `<strong class="gold">${d.pack} at once · Extra pay</strong>` : ''}
  ${d.healed > 0 ? '<small class="good">Moonfang · +' + (+d.healed.toFixed(2)) + ' health</small>' : ''}
  ${d.recovered ? '<small>Grave recovered</small>' : ''}
  ${d.challenge ? `<strong class="${d.challenge==='won'?'gold':'bad'}">${d.challenge==='won'?'Double bounty won':'Challenge lost · Standard reward'}</strong>` : ''}
  ${d.quest ? '<small>Quest complete · '+e(d.quest)+'</small>' : ''}
  ${d.relic ? relicRow(d.relic,history ? 'Relic found' : 'Relic · Bank at an inn') : ''}
  ${d.rows.slice().sort((a,b)=>upgrade(b)-upgrade(a)).map(itemRow).join('')}
  ${d.gold ? `<div class="dropRow coins"><span class="ic">${G.icon({g:'coin',v:d.gold})}</span>${U.money(d.gold)}${d.xp?'<span>+'+U.n(d.xp)+' XP</span>':''}</div>` : ''}
  ${d.home && !history ? '<small>Heading home with '+e(d.home)+'</small>' : ''}`;
const recent = c => c.drops?.log || [];
const find = d => d.relic || d.rows.some(r=>!r.lost && G.item(r.id)?.slot);
const best = d => d.relic ? 4 : Math.max(0,...d.rows.map(r => r.lost ? 0 : G.item(r.id)?.q || 0));
// The full encounter receipt and the pinned gear notice have separate
// lifetimes. Ordinary loot never replaces an undismissed find.
const pin=document.getElementById('fieldFind');
let pinned;
U.acts.hideFind=()=>{pinned=null;pin.hidden=true;};
function pinFind(c,d){
  const rows=d.rows.filter(r=>!r.lost && (r.outcome==='Equipped'||G.item(r.id)?.q>=3));
  if(!rows.length)return;
  const row=rows.find(r=>r.outcome==='Equipped')||rows[0],item=G.item(row.id);
  pinned={id:c.id,since:c.trip.since};
  U.put(pin,`<button type="button" data-a="sheet" data-v="drops" class="fieldReceipt" title="Open loot history">
    <span class="ic q${item.q}">${G.icon(item)}</span>
    <span class="fieldPrize"><span class="q${item.q}">${e(item.n)}</span>${rows.length>1?' +'+(rows.length-1):''}</span>
    <span class="fieldPay">${row.outcome==='Equipped'?'Auto-equipped':quality[item.q]}<span>Loot history ›</span></span>
  </button><button type="button" data-a="hideFind" aria-label="Dismiss recent loot">×</button>`);
}
let mode = 'all', seen = '', pending = '', started = 0, until = 0;
try { mode = localStorage.getItem('sherwood.loot') || mode; } catch {}
U.acts.hideLoot = () => { pending = ''; until = 0; popup.hidden = true; };
U.acts.lootMode = v => {
  mode = v; U.acts.hideLoot(); U.acts.hideFind();
  try { localStorage.setItem('sherwood.loot',v); } catch {}
};
// Present the lesson once per character on this device. The sheet stays
// available from the haul and the quest drawer if it was closed or skipped.
const shown = new Set();
const introduce = c => {
  if (c.relicLesson !== 'found' || !c.trip?.relics?.includes('fang') ||
      c.trip.phase !== 'work' || c.trip.home1 || c.trip.hunted || c.trip.cue || X.busy(c) ||
      !U.dock() || U.sheet || U.fighting || document.hidden || mode === 'off') return;
  const key = 'sherwood.fang.' + c.id;
  if (shown.has(key)) return;
  shown.add(key);
  try {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key,'1');
  } catch {}
  U.show('relics','fang');
};
U.paintLoot = c => {
  introduce(c);
  const d = recent(c).at(-1);
  const current = d && c.trip && d.t >= c.trip.since;
  const active = current && U.dock() && !U.fighting && !c.trip.hunted && !document.hidden && !U.sheet;
  const key = c.id + ':' + d?.t;
  const field = !!(c.trip?.roam||c.trip?.enterField&&c.trip?.fieldPos);
  if(pinned&&(pinned.id!==c.id||pinned.since!==c.trip?.since))U.acts.hideFind();
  if (key !== seen) {
    seen = key; until = 0; popup.hidden = true;
    // On the realm the reward can arrive before the fight overlay closes.
    // Reserve that receipt now, and start its timer on the first visible frame.
    pending = current && c.t-d.t < 4 && !document.hidden && U.dock() && mode !== 'off' &&
      (mode === 'all' || find(d) || d.boss) ? key : '';
  }
  const first = active && pending === key;
  const changed = active && until>Date.now() && popup.hasAttribute('data-foot')!==field;
  if (first || changed) {
    pending = '';
    if (first) started = Date.now();
    until=field ? Infinity : started+(find(d)||d.boss?12500:5800);
    if(field)pinFind(c,d);
    popup.toggleAttribute('data-foot',field);
    popup.dataset.quality = best(d);
    popup.dataset.challenge = d.challenge || '';
    const paid = d.rows.find(r => r.source==='Patrol commission' || r.source==='Quest reward');
    const extra = d.rows.filter(r => r!==paid);
    popup.dataset.receipt = paid && d.gold && !d.relic && !d.challenge && !extra.some(r=>G.item(r.id)?.slot) ? 'paid' : '';
    if(first)popup._h = null;
    // On phones, give both prizes equal space above the fight. The
    // original receipt (including secondary drops) stays in the ledger.
    const prizes = d.challenge==='won' ? d.rows.filter(r=>r.source==='Bounty' || r.source==='Double bounty') : [];
    const summary = prizes.length===2 ? `<div class="pairPrizes">
      <button class="gold" data-a="sheet" data-v="drops">Double bounty won · Details ›</button>
      <button data-a="hideLoot" aria-label="Close loot">×</button>
      ${prizes.map(r=>{ const it=G.item(r.id); return `<button data-a="item" data-v="${e(r.id)}" class="q${it.q}">
        <span class="ic q${it.q}">${G.icon(it)}</span><small>${e(r.outcome)}</small><b>${e(it.n)}</b>
      </button>`; }).join('')}
    </div>` : '';
    const rows=d.rows.filter(r=>!r.lost&&G.item(r.id)).sort((a,b)=>Number(b.outcome==='Equipped')-Number(a.outcome==='Equipped')||G.item(b.id).q-G.item(a.id).q);
    const row=rows[0],it=row&&G.item(row.id);
    const icon=it||{g:'coin',v:d.gold};
    const title=d.relic?G.RELICS[d.relic].n:it?it.n:d.name;
    const mini=`<span class="dropMini"><span class="ic">${G.icon(icon)}</span><span>
      <b class="q${best(d)}">${e(title)}${row?.n>1?' ×'+row.n:''}${rows.length>1?' +'+(rows.length-1):''}</b>
      <small>${d.gold?U.money(d.gold):''} ${d.xp?'+'+U.n(d.xp)+' XP':''} ›</small></span></span>`;
    U.put(popup,`${summary}<div class="dropTitle"><span>${e(d.name)}<small>Level ${d.level}${d.boss?' · Boss':''}</small></span>
      <button data-a="hideLoot" aria-label="Close loot">×</button></div>
      <div class="dropList">${contents(d)}</div>
      <button class="dropFoot" data-a="sheet" data-v="drops" aria-label="Loot history"><span class="dropLink">Loot history ›</span>${mini}</button>`);
    popup.scrollTop = 0;
    if (first && G.stage?.sound) Sound.play(best(d) >= 3 ? 'glint' : find(d) ? 'loot' : 'coins');
  }
  pin.hidden=!(pinned&&active&&c.trip.roam);
  const inspecting = popup.matches(':hover') && matchMedia('(hover:hover)').matches || popup.contains(document.activeElement);
  popup.hidden = !active || !until || (Date.now() > until && !inspecting);
};
U.autoEquip = c => `<label class="tog"><input type="checkbox" data-c="autoEquip" ${c.set.auto !== 0 ? 'checked' : ''}>Equip upgrades automatically</label>`;
U.acts.autoEquip = (on,c) => { c.set.auto = on ? 1 : 0; U.save(); };
U.sheets.drops = c => {
  const list = recent(c).slice().reverse();
  return U.head('Loot history', 'Last 20 encounters · Items are collected automatically') +
    U.chips('lootMode',mode,[['all','Every kill'],['gear','Gear, relics & bosses'],['off','No pop-ups']]) + U.autoEquip(c) +
    (list.map(d=>`<section class="ledger"><h3>${e(d.name)} <small>Lv ${d.level}</small></h3>${contents(d,true)}</section>`).join('') || '<p>Your first kill will appear here.</p>');
};
U.finds = t => {
  const rows = (t.finds || []).slice().reverse().flatMap(d=>d.rows.filter(r=>!r.lost && G.item(r.id)?.slot).map(r=>itemRow({...r,source:d.name})));
  const outcomes = (t.relicResults || []).map(r => relicRow(r.k,
    r.outcome === 'banked' ? 'Banked · Rank ' + r.rank + ' · ' + G.RELICS[r.k].effect(r.rank) :
    r.outcome === 'early' ? 'Arrived ' + U.dur(r.left) + ' too early · Still rank ' + r.rank + ' · Try returning when ready' :
    'Lost with the haul · Hunt again')).join('');
  const finds = t.how && t.relicResults ? [] : t.relics || [];
  return outcomes + finds.map(k=>relicRow(k,t.how?'Found':'Carry to an inn')).join('') +
    (rows.length ? '<h3>Recent gear</h3><div class="ledger">'+rows.join('')+'</div>' : '');
};
U.acts.attune = k => U.order('order',{orders:{relic:k}});
const carryNote = (c,k) => {
  const {rank,need,left,eligible,roadOnly} = X.relicTiming(c,k);
  if (rank >= 3) return 'Mastered';
  if (eligible != null) return (left ? U.dur(left) + ' until ready' : 'Ready to bank') + (roadOnly ? ' · Walk home' : '');
  return need ? 'Carry for ' + U.dur(need) + ' after discovery, including the walk home.' + (roadOnly ? ' Return by road only.' : '') : 'Bank at any inn.';
};
const progress = (c,k) => c.trip?.relics?.includes(k) ? 'Unbanked · ' + carryNote(c,k) : c.relics?.[k] >= 3 ? 'Mastered' : (c.tracks?.[k] || 0) + ' / ' + G.relicLimit(c,k);
// A one-trip hunt should never end at an intervening inn. Prefer safe
// ground, then nearby targets that still give experience.
const trailTo = (c,k) => {
  let best;
  for (const p of G.PLACE) {
    if (p.k!=='wild' || !G.zoneOK(c,G.ZONE[p.z])) continue;
    const mob = X.prey(c,p).filter(m=>G.relicFor(m[2])===k).sort((a,b)=>Math.abs(a[3]-c.lvl)-Math.abs(b[3]-c.lvl))[0];
    if (!mob) continue;
    const route = X.route(c,c.at,p.i);
    if (!route || (!X.firstRide(c,p) && route.legs.some(l=>G.welcome(c,G.PLACE[l.to])))) continue;
    const score = (G.risky(c,p.z)?600:0) + (X.firstRide(c,p)?5:route.sec) + 45*Math.abs(mob[3]-c.lvl);
    if (!best || score<best.score) best={p,mob,score};
  }
  return best;
};
U.acts.trackRelic = (k,c) => {
  if (c.relicLesson) throw Error('Bring your first relic home first.');
  const choice = trailTo(c,k);
  if (!choice || c.trip || c.fly) throw Error('Check your route at the inn.');
  U.f = {o:{...c.duty,goal:'hunt',place:choice.p.i,quarry:choice.mob[0],returnOn:'relic',again:0}};
  U.show('out');
};
U.acts.fangHome = async () => { await U.order('bank',{how:'walk'}); U.close(); };
U.sheets.relics = (c,focus) => {
  if (c.relicLesson === 'locked') return U.head('Finish your first Road quest');
  if (c.relicLesson === 'found') {
    const held = c.trip?.relics?.includes('fang');
    const heal = +(G.cur(c).hp * .01).toFixed(2);
    return U.head('Your first relic',held ? 'In your haul · Return to an inn' : 'Lost with your haul') +
      `<section class="relicCard"><div>${emblem('fang')}<div><h3>Moonfang</h3><small>Rank 1 · Recovery</small></div></div>
      <p>Every outdoor kill restores <b class="good">1% of your maximum health</b>. That’s ${heal} health per kill at your level.</p></section>
      <p>${held ? 'Bring Moonfang to an inn to make it permanent. It will equip automatically. If you lose your haul first, you lose the fang.' : 'Defeat a beast or finish another Road quest to recover Moonfang. Bring it to an inn to activate it.'}</p>
      ${held && c.trip.phase==='work' && !c.trip.home1 && !X.busy(c) ? U.btn('fangHome','','Walk home with Moonfang','cta') : ''}
      ${U.btn('close','',held && !c.trip.home1 ? 'Keep adventuring' : 'Continue','alt')}`;
  }
  const keys = Object.keys(G.RELICS).sort((a,b)=>(b===(focus || c.duty.relic))-(a===(focus || c.duty.relic)));
  return U.head('Relics of Sherwood','Attune one at an inn') +
    '<p class="lead">Only the attuned relic grants its power. Swap at the inn for free. Each matching outdoor kill can drop a relic. The last kill on the counter guarantees it. Bank one rank per trip, up to three. Your first relic attunes automatically. Unbanked relics disappear if you lose your haul.</p>' +
    keys.map(k=>{
      const r = G.RELICS[k], rank = c.relics?.[k] || 0, active = c.duty.relic === k;
      const held = c.trip?.relics?.includes(k);
      const choice = rank<3 && !c.trip && !c.fly && trailTo(c,k);
      return `<section class="relicCard"><div>${emblem(k)}<div><h3>${r.n}</h3><small>${active?'Attuned · ':''}Rank ${rank} / 3</small></div></div>
        <p>${r.effect(rank || 1)}</p>${!held && rank<3 ? `<p>${carryNote(c,k)}</p>` : ''}
        ${rank<3 ? U.bar(held?1:(c.tracks?.[k] || 0)/G.relicLimit(c,k),r.types.join(' or '),progress(c,k),'linear-gradient(#b384df,#693fa0)') : ''}
        ${choice ? U.btn('trackRelic',k,'Plan a hunt<small>'+e(choice.mob[1])+' · '+e(choice.p.n)+'</small>','alt') : ''}
        ${rank && !active && !c.trip && !c.fly ? U.btn('attune',k,'Attune','alt') : ''}
      </section>`;
    }).join('');
};
U.trail = c => {
  const t = c.trip, d = recent(c).at(-1), goal = X.goal(c);
  const k = c.relicLesson ? 'fang' : t?.relics?.at(-1) || (t && G.relicFor(c.F?.m.type)) || c.duty?.relic || 'fang';
  return `<div class="trail">${c.relicLesson === 'locked' ? '' : `<button data-a="sheet" data-v="relics:${k}"> ${emblem(k)}<span>${G.RELICS[k].n}<small>${c.relicLesson ? (t?.relics?.includes(k) ? 'Bring to an inn' : 'Recover from a beast') : c.duty.relic === k ? 'Attuned · Rank '+c.relics[k] : progress(c,k)}</small></span></button>`}
    <button data-a="sheet" data-v="drops">Loot history<small>${d ? e(d.name) : 'No kills yet'}</small></button></div>
    ${goal && !t.home1 ? '<small>Head home with '+e(goal.label)+(goal.need?' · '+goal.count+' / '+goal.need:'')+'</small>' : ''}`;
};
const choices = [['','Normal route'],['relic','Any relic on discovery'],['upgrade','An upgrade'],['rare','Rare or better'],['cloth10','10 cloth'],['cloth25','25 cloth'],['meat10','10 meat'],['meat25','25 meat']];
U.huntOrders = (c,o,p,live) => {
  const prey = o.goal === 'hunt' ? X.prey(c,p) : [], m = prey.find(x=>x[0]===o.quarry);
  const options = choices.filter(([id])=>!c.relicLesson || id!=='relic');
  const selected = o.returnOn?.startsWith('ready:') ? o.returnOn.slice(6) : null;
  const key = m && G.relicFor(m[2]);
  if (!c.relicLesson) for (const k of Object.keys(G.RELICS)) {
    if (k === selected || (k === key || c.trip?.relics?.includes(k)) && (c.relics?.[k] || 0) < 3)
      options.push(['ready:'+k,G.RELICS[k].n+' when ready']);
  }
  let target = '';
  if (prey.length) {
    target = `<label>Hunt in ${e(p.n)}<select data-c="${live?'huntLive':'huntPlan'}"><option value="">All local creatures</option>${prey.map(x=>`<option value="${x[0]}" ${x===m?'selected':''}>${e(x[1])} · ${x[3]}${x[3]!==x[4]?'–'+x[4]:''}</option>`).join('')}</select></label>`;
    if (m) {
      const k = !c.relicLesson && G.relicFor(m[2]), loot = G.preyDrops(c,m);
      target += `<div class="ledger">${k?relicRow(k,progress(c,k)+' · '+m[2]):''}
        ${k && !c.trip?.relics?.includes(k) ? '<p>'+carryNote(c,k)+'</p>' : ''}
        ${loot.ids.length ? `<p>${loot.source?e(loot.source)+' · ':''}${loot.chance}% for ${loot.ids.map(U.link).join(' or ')}</p>` : ''}
        <p>Gear ${(2.2*(1+.25*G.attuned(c,'key'))).toFixed(2)}% before road bonuses · Tracking pauses quests.</p></div>`;
    }
  }
  return target + `<label>Head home early with<select data-c="${live?'returnLive':'returnPlan'}">${options.map(([id,label])=>`<option value="${id}" ${id===o.returnOn?'selected':''}>${label}</option>`).join('')}</select></label>` +
    (selected ? `<small>Camp after the find until the walk home can complete the carry time. The road stays dangerous. Your ${o.hours}h limit and full bags can send you back early.</small>` :
     o.returnOn==='relic' ? '<small>Walk home as soon as any relic drops. Higher ranks may arrive too early.</small>' :
     o.returnOn==='rare'?'<small>Keep rare drops instead of disenchanting them. Leave a bag slot free.</small>':'');
};
U.acts.huntPlan = (v,c) => (U.f.o ||= {...c.duty}).quarry = v===''?null:+v;
U.acts.returnPlan = (v,c) => {
  (U.f.o ||= {...c.duty}).returnOn = v;
  U.paint(1); // Refresh the risk explanation even when the select still has focus.
};
U.acts.huntLive = (v,c) => U.order('order',{orders:{place:c.trip.at, quarry:v===''?null:+v}}).catch(x=>U.toast(x.message));
U.acts.returnLive = v => U.order('order',{orders:{returnOn:v}}).then(()=>U.paint(1)).catch(x=>U.toast(x.message));
}
