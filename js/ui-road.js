// The Road tab: what is happening right now, and everything you decide about a trip. At an inn: setting out, travel, the garrison, post.
{
const G = globalThis.WI, U = G.ui, e = U.e, n = U.n, X = G.road, H = 3600, K = G.ROAD;
const at = U.at, zone = z => G.t(z), pn = p => e(G.t(p.n)), cls = f => `level ${f.lvl} ${e(G.t(G.RACES[f.race].n).replace(/ \(.*/, ''))} ${G.CLASSES[f.cls].n}`;
const GOAL = {quests:['Quests', 'Do quests, moving on as you level'], hunt:['Hunt', 'Kill creatures in one place'], Mining:['Mine', 'Dig ore and stone'], Herbalism:['Pick herbs', 'Gather herbs'], Fishing:['Fish', 'Fish the waters there']};
const FOE = {avoid:['Run', 'Try to slip away whenever someone attacks.'], even:['If it is even', 'Fight when the odds are fair, run when they are not.'], fight:['Always fight', 'Carry on working, and fight whoever comes.'], hunt:['Hunt them', 'Search for enemies more often along your route.']};
const PACE = {careful:['Careful', 'Rests below 90% health and runs early. Brings home 10% less.'], steady:['Steady', 'Rests below 80% health. Runs below 38%, or from three at once.'], push:['Push it', 'Rests little, runs late, and stumbles into bigger groups. Brings home 12% more.']};
const chips = (a, cur, o, even = 1) => `<div class="chips ${even ? 'even' : ''}">${o.map(([v, l]) => `<button type="button" data-a="${a}" data-v="${e(v)}" aria-pressed="${cur == v}">${l}</button>`).join('')}</div>`;
const pctOf = x => `${Math.round(x * 100)}%`, times = x => `×${x.toFixed(2)}`;
const tile = (a, v, d, t, s, off) => `<button type="button" data-a="${a}" data-v="${v}" ${off ? 'disabled' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${d}"/></svg><span>${t}<small>${s}</small></span></button>`;
const I = {fly:'M2 13l20-9-7 17-3-7zM12 14l10-10', forge:'M3 9h13q0 4-5 5v3h3v3H4v-3h3v-3Q3 13 3 9zM17 3h5v4h-5zM18 7h3v7h-3z', flag:'M5 2h2v20H5zM8 3h12l-4 5 4 5H8z', post:'M2 5h20v14H2zm2 3v9h16V8l-8 6z', bag:'M8 7a4 4 0 118 0h3l2 15H3L5 7zm2 0h4a2 2 0 10-4 0z', scroll:'M5 3h14v15q0 3-3 3H8q-3 0-3-3zM8 7h8v2H8zm0 4h8v2H8z'};
U.odds = p => p > .8 ? 'You should win' : p > .6 ? 'You have the edge' : p > .42 ? 'An even fight' : p > .22 ? 'They have the edge' : 'You should run';
const oddsLine = p => `<b class="${p > .6 ? 'good' : p > .42 ? 'gold' : 'bad'}">${U.odds(p)}</b>, about ${Math.round(p * 20) * 5}% if you leave it to your plan`;
U.deep = d => d < 900 ? 'close to an inn' : d < 2200 ? 'a fair way out' : d < 3800 ? 'deep in the wild' : 'as deep as it gets';

// ---------- now ----------
const doing = c => {
  const t = c.trip, p = c.ph || {}, a = c.act;
  if (a && a.t === 'inst') { const d = G.INST[a.n], b = c.run ? c.run.b : 0; return p.k === 'fight' && c.E ? c.E.boss ? `Boss ${b + 1} of ${d.bosses.length}: ${e(c.E.n)}` : 'Clearing the way' : p.k === 'ghost' ? 'Getting back up after a wipe' : `On the way to ${e((d.bosses[b] || {}).n || 'the exit')}`; }
  if (t.phase === 'camp' && !t.stay && t.relics?.some(k => c.duty.returnOn === 'ready:' + k)) return 'Camping until the relic can be banked';
  if (t.phase === 'camp') return t.stay ? 'Sitting by the fire' : 'Catching your breath';
  if (p.k === 'scout') return p.waiting ? 'Scouting' : 'Next gathering spot';
  if (p.k === 'gather') return `Gathering ${e(p.n)}`;
  return 'Following the trail';
};
const hunted = c => { const h = c.trip.hunted, f = h.foe;
  return `<div class="hunt"><div class="at"><div><h3>You are hunting ${U.nm(f.n)}</h3><small style="color:#ffd9d0">${cls(f)}${f.one ? ', on their one life' : ''}</small></div><b class="clock" id="hclock">${U.clock(h.until - c.t)}</b></div><p>${oddsLine(X.odds(c, f))}.</p>${U.btn('sheet', 'foe', 'Size them up', 'alt')}</div>`; };
const TRAIT = {
  fury:'Deals 60% more damage below half health.',
  guard:'Takes 45% less damage for the first 3 seconds.',
  drain:'Heals for 40% of the damage dealt.'
};
const attributes = {str:'STR',sta:'STA',agi:'AGI',armor:'armor',int:'INT',spi:'spirit',sp:'spell power',ap:'attack power'};
const rewardStats = it => [
  it.dps && it.dps+' DPS',
  ...Object.entries(it.st).map(([k,v])=>'+'+v+' '+(attributes[k] || k))
].filter(Boolean).join(' · ');
const intent = (c, h) => c.reward?.zone === h.z.n && c.reward.index === h.q.i ? c.reward.pick : 'auto';
const icon = id => { const it = G.item(id); return `<span data-preview="${e(id)}" class="ic q${it.q}">${G.icon(it)}</span>`; };
const track = (q,progress) => `<span class="tracks" aria-hidden="true">${Array.from({length:q.s.need},(_,i)=>`<i${i<progress?' class="filled"':''}></i>`).join('')}<b></b></span>`;
const bounty = (c,h) => {
  const {q,z,progress,meat,skip} = h, s = q.s, ready = progress>=s.need, auto = intent(c,h)==='auto';
  const double=['armed','fighting'].includes(h.challenge);
  const tactics = h.canPair ? h.paired ? 'Two at a time' : 'Hunt pairs' : meat && skip ? 'Bait' : '';
  const warning = double ? c.F?.m?.struck ? TRAIT[s.trait] : 'Double bounty · Heavy blow at 70%' : h.challenge==='open' && c.gold>=h.fee ? 'Double bounty · '+h.fee+'c · Heavy strike' : '';
  const item = G.huntReward(c,z,q), ids = G.huntRewards(c,q);
  return `<button class="bounty${ready?' ready':''}" data-a="sheet" data-v="bounty">
    <span class="bTitle">${e(q.n)}</span>
    <span class="bTarget">${ready ? 'Defeat '+e(s.leader) : e(s.aim[0][1])+' <b>'+progress+' / '+s.need+'</b>'}</span>
    ${track(q,progress)}
    <span class="bIcons">${auto||double?ids.map(icon).join(''):icon(item)}</span>
    <span class="bAction">${[tactics,double?'Both items':auto?'Reward':'Pick'].filter(Boolean).join(' · ')} ›</span>
    ${warning || ready || meat && skip ? '<span class="bTrait">'+(warning || (ready?TRAIT[s.trait]:'Use bait to lure '+e(s.leader)+' early ›'))+'</span>' : ''}
  </button>`;
};
// The button names the exact hunt visible when it was drawn. A late tap
// cannot choose the next reward or spend meat on a different leader.
U.acts.bounty = async v => {
  const [zone,i,pick] = v.split(':'), choice = pick==='0'||pick==='1'?+pick:pick;
  await U.order('order',{orders:{zone,bounty:+i,choice}});
  if (choice==='pairs' || choice==='single') { U.close(); U.toast(choice==='pairs'?'Two at a time from the next fight':'One at a time from the next fight'); }
  if (choice==='bait') { U.close(); U.toast('The leader is coming next'); }
  if (choice==='challenge') { U.close(); U.toast('Double bounty accepted. Watch for its heavy blow.'); }
};
U.acts.showBait = () => document.querySelector('#sheet .baitOffer')?.scrollIntoView({block:'nearest'});
U.sheets.firstBoots = c => U.head('Innkeeper’s boots','First hunt · '+Math.min(3,c.st.kills)+' / 3') +
  '<p>Defeat three creatures to earn boots for your class. Each creature in a group counts.</p>' +
  '<p>'+(c.set.auto===0 ? 'Open your loot to equip them.' : 'An upgrade equips automatically.')+'</p>' +
  U.btn('close','','Back to the hunt','cta');
U.sheets.bounty = c => {
  const h = X.contract(c);
  if (!h) return U.head('Hunt ended') + U.btn('close','','Back to the road');
  const {q,z,progress,meat,skip,challenge,fee,windup} = h, s = q.s;
  const double = challenge==='armed' || challenge==='fighting';
  const auto = intent(c,h)==='auto', selected = G.huntReward(c,z,q);
  const choose = (v,label,off) => U.btn('bounty',z.n+':'+q.i+':'+v,label,off?'alt':'',off);
  const pairs = h.canPair ? `<div class="contract"><b>Hunt size</b>${h.paired?'Two at a time':'One at a time'}
    <p>Two creatures attack together. The second pays ${Math.round(G.EXTRA*100)}% more, and it is easier to die. Lasts until the leader arrives, or until you have to run.</p>
    ${h.paired ? choose('single','One at a time') : choose('pairs','Hunt pairs')}</div>` : '';
  const warning = 'At 70% health the leader winds up a blow worth half your health. Fight it yourself and you can interrupt it, stun it or step away. Your plan sometimes misses it.';
  const offer = challenge==='open' ? `<div class="contract"><b>Double bounty</b>Win both items. Leader gains 50% health.
      <p>${warning} No refunds.</p>
      ${choose('challenge','Risk '+fee+' copper',c.gold<fee)}
      ${c.gold<fee?'<small>Carrying '+U.money(c.gold)+'</small>':''}</div>` : '';
  const status = challenge==='failed' ? '<p class="bad">Challenge lost. The normal bounty is still yours to earn.</p>'
    : windup ? '<b class="bad">It is winding up a heavy blow!</b>'
    : double ? c.F?.m?.struck && challenge==='fighting' ? '<b>Strike landed. Finish the fight!</b>' : '<p>'+warning+'</p>' : '';
  return U.head(e(q.n),`Hunt ${q.i+1} · ${zone(z.n)}`) + storyButton(c) +
    `<div class="contract"><span class="bTarget">${e(s.aim[0][1])} <b>${progress} / ${s.need}</b></span>
      ${track(q,progress)}<b>${e(s.leader)}</b> · ${TRAIT[s.trait]}${status}</div>
    ${offer||pairs?'<div class="huntOrders">'+offer+pairs+'</div>':''}
    <h3>${double?'Double bounty · Win both':'Choose one reward'}${skip?'<button class="baitJump" data-a="showBait">Bait ↓</button>':''}</h3>
    <div class="list">${G.huntRewards(c,q).map((id,i)=>{
      const it = G.item(id), u = G.upgrade(c,id), active = double || selected===id;
      const gain = !u?.can ? 'Can’t equip yet' : !u.old ? 'Empty slot' : (u.pct > 0 ? '+' : '')+Math.round(u.pct)+'% score';
      return `<div class="row${active?' on':''}">${U.ico(id)}<div class="m">${U.link(id)}<small>${e(rewardStats(it))}</small><small>${it.kind} · <span class="${u?.d>0?'good':'dim'}">${gain}</span></small></div>${double?'':choose(i,active&&!auto?'Chosen':'Pick',active&&!auto)}</div>`;
    }).join('')}</div>
    ${double?'':`<div class="at"><div><b>${auto?'Automatic choice':'Your choice is saved'}</b><small>${auto?'The better upgrade wins when the leader falls.':'You can change it until the leader falls.'}</small></div>${!auto?choose('auto','Use auto'):''}</div>`}
    ${skip ? `<div class="contract baitOffer"><b>Draw out ${e(s.leader)}</b><p>Skip ${skip} fight${skip===1?'':'s'} and give up the XP and drops.</p>${meat ? choose('bait','Use 1 '+e(meat)) : '<small>Requires one raw meat in your bags.</small>'}</div>` : progress<2 ? '<p class="lead">After two kills, raw meat can lure the leader early.</p>' : ''}
    ${U.btn('close','','Back to the hunt','alt')}`;
};
// The word for a place, and nothing more exact than that
const mood = U.mood = (c, p) => { const m = X.mood(c, p); return m === 'safe' ? '' : `<span class="mood ${m}">${m[0].toUpperCase() + m.slice(1)}</span>`; };
// What stands in front of you, and what you can do about it
// Keep the phone drawers independent of the trip and its per-second redraws.
let drawer='';
U.acts.roadDrawer = name => {
  drawer=drawer===name?'':name;
};
const roadTools = c => {
  const op=G.explore.roadAction(c);
  return '<span class="roadTools">'+
    (op?`<button type="button" data-a="roam" data-v="${op}" aria-label="Explore on foot">
      <span>Explore<span> on foot</span></span><kbd aria-hidden="true">WASD</kbd></button>`:'')+
    ['Quests','Travel'].map(name=>
      `<button type="button" data-a="roadDrawer" data-v="${name}" aria-controls="road${name}" aria-expanded="${drawer===name}">${name}</button>`
    ).join('')+'</span>';
};
const ahead = (c,tools='') => {
  const t = c.trip, F = c.F; if (!t || t.phase === 'camp' || t.phase === 'fight' || c.act?.t !== 'road') return tools?'<div class="ahead"><div>'+tools+'</div></div>':''; const place = mood(c, at(t.at)), k = t.streak || 0, run = k ? `<span class="streak">${k} in a row <b>+${k * 10}%</b></span>` : '', then = t.then ? `<small>${{bank:'Heading home', go:'Moving on', camp:'Making camp'}[t.then[0]]} when this is over</small>` : '';
  if (X.busy(c)) return `<div class="ahead fighting"><div>${place}${run}${tools}</div><p>${F.adds.length ? `<b class="bad">${F.adds.length + 1} of them.</b> ${F.adds.map(m => e(m.n)).join(', ')} ${F.adds.length > 1 ? 'are' : 'is'} on you too.` : F.m.strikeAt && !F.m.struck ? '<b class="bad">It is winding up a heavy blow!</b>' : F.m.ran && !F.m.told ? `<b class="bad">${e(F.m.n)} is running for help!</b>` : `Fighting ${e(F.m.n)}`}</p>${then}${U.btn('flee', '', 'Run', 'alt')}</div>`;
  if(t.bypass)return `<div class="ahead"><div>${place}${tools}</div><p>Walking around ${e(G.t(t.bypass.name))} · <b id="bypassTime">${Math.ceil(t.bypass.end-c.t)}s</b></p></div>`;
  const a = t.phase === 'work' && t.ahead; if (!a?.m?.length) return `<div class="ahead"><div>${place}${run}${tools}</div>${then}</div>`;
  const patrol = X.mastery(c);
  const status = !patrol ? '' : patrol.done < patrol.need
    ? tools ? '' : `<small>Patrol · ${patrol.done}/${patrol.need} ${patrol.need === 3 ? 'leaders defeated' : 'local quest complete'}</small>`
    : U.btn('patrol', patrol.zone, patrol.on ? 'Stop patrol' : 'Start auto patrol', 'alt');
  const lesson = patrol && patrol.done < patrol.need && c.duty.goal==='quests' && c.st.quests < 3 && X.contract(c);
  if (lesson && a.m.length===1) {
    const mob=a.m[0], boss=!!mob.trait, first=!c.st.kills;
    const {q,progress}=lesson, need=q.s.need;
    const boots=c.st.kills<3 && c.lvl<=2;
    const goal=boss ? 'Leader · Watch for Crush' : boots ? 'Innkeeper’s boots · '+c.st.kills+' / 3' : e(q.s.leader)+' · '+progress+' / '+need;
    const action=boss ? 'Face the leader' : first ? 'Attack' : 'Attack again';
    return `<div class="ahead firstTrack">
      <div><button type="button" class="trackGoal" data-a="sheet" data-v="${boots?'firstBoots':'bounty'}" >${goal} ›</button>${tools}</div>
      <div class="btns fill">${U.btn('pull','',action+'<small>'+e(mob.n)+' · '+mob.lvl+'</small>','cta')}
      ${boss || first ? '' : U.btn('more','','Pull two<small>+60% extra</small>','alt')}
      ${first ? '' : U.btn('skip','','Walk round','alt')}</div></div>`;
  }
  const m = a.m, names = [...new Set(m.map(x => x.n))].map(x => { const n = m.filter(y => y.n === x).length; return `<b class="${U.con(c, Math.max(...m.filter(y => y.n === x).map(y => y.lvl)))}">${n > 1 ? n + ' × ' : ''}${e(x)}</b> ${m.find(y => y.n === x).lvl}`; }).join(', ');
  return `<div class="ahead"><div>${place}${run}${status}${tools}</div><p>${m[0].trait ? 'The leader is here: ' : 'Ahead: '}${names}</p>${then}<div class="btns fill">${U.btn('pull', '', `Attack<small>${m.length > 1 ? `+${(m.length - 1) * 60}% for the extra` : patrol && !patrol.on ? 'hold in combat' : 'fight it yourself'}</small>`, 'cta')}${m[0].trait ? '' : U.btn('more', '', 'One more', 'alt', m.length >= K.maxFoes)}${U.btn('skip', '', 'Walk round', 'alt')}</div></div>`;
};
const duel = c => {
  const s = G.cur(c), g = c.act?.t==='inst' && c.E, F = c.F, foe = F && !F.over && c.ph?.k==='fight' && F.m;
  const resting = c.ph?.k==='rest';
  return `<div class="duel fieldFight">
    <div><span><span>${g?'Tanks':U.nm(c.name)}</span><b id="currentHP"></b></span><div class="bar"><i id="mehp"></i></div><div class="bar thin ${g?'':s.res}"><i id="meres"></i></div></div>
    <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M2 2l6 2 14 15 3-3 2 2-3 3 5 5-3 3-5-5-3 3-2-2 3-3L4 8zm28 0-2 6-8 8-4-4 8-8zM13 16l4 4-3 3 2 2-2 2-3-3-5 5-3-3 5-5-3-3 2-2 3 3z"/></svg>
    <div>${g || foe ? `<span class="${foe?U.con(c,foe.lvl):''}">${e((g||foe).n)}${foe?' · '+foe.lvl:''}</span><div class="bar foe"><i id="foehp"></i></div>` : `<span class="dim">${resting?'Recovering':c.ph?.k==='turnin'?'Reward collected':'On the trail'}</span><div class="bar way"><i id="nextMob"></i></div>`}</div>
    <small id="ability"></small><small id="enemyHP"></small>
  </div>`;
};
const way = (id, l) => `<div><div class="facts" style="justify-content:space-between"><span>${l}</span><b id="wayt"></b></div><div class="bar way"><i id="way"></i></div></div>`;
U.acts.commission=async v=>{
  const [zone,index,pick]=v.split(':');
  await U.order('order',{orders:{zone,commission:+index,pick:pick==='roll'?null:+pick}});
  U.close();
};
U.sheets.commission=c=>{
  const h=X.patrol(c);
  if(!h)return U.head('Patrol ended')+U.btn('close','','Return');
  const key=h.z.n+':'+h.index+':';
  return U.head('Patrol commission',zone(h.z.n)+' · Quest '+(h.index+1))+
    '<p>Reserve one reward or keep the random roll. The item adapts if you change specialization.</p>'+
    '<div class="list">'+h.ids.map((id,i)=>{
      const it=G.item(id),up=G.upgrade(c,id),selected=h.pick===i;
      const label=!up?.can?'Requires level '+it.req:!up.old?'Empty slot':(up.pct>0?'+':'')+Math.round(up.pct)+'% gear score';
      return '<div class="row'+(selected?' on':'')+'">'+U.ico(id)+'<div class="m">'+U.link(id)+'<small>'+e(rewardStats(it))+'</small><small>'+e(label)+'</small></div>'+U.btn('commission',key+i,selected?'Reserved':'Reserve',selected?'alt':'',selected)+'</div>';
    }).join('')+'</div>'+U.btn('commission',key+'roll',h.pick===null?'Random gear selected':'Keep random gear instead','alt',h.pick===null)+U.btn('close','','Back to patrol','alt');
};
const patrol=(c,z,q)=>{
  // The next quest is already queued while the hero turns this one in.
  // Let the player see what happened to their choice before offering another.
  const last=c.drops?.log?.at(-1);
  const earned=c.ph?.k==='turnin' && last?.quest && last.rows.find(r=>r.source==='Patrol commission'||r.source==='Quest reward');
  if(earned){
    const item=G.item(earned.id);
    return '<button class="reserveGear paid" data-a="sheet" data-v="drops">'+icon(earned.id)+
      '<span class="q'+item.q+'">'+e(item.n)+'<small>'+e(earned.outcome)+' · Loot history ›</small></span></button>';
  }
  const done=G.huntProgress(c,z,q), pay=G.questPay(c,q);
  const title=q.n==='Patrol '+z.n?'Patrol '+zone(z.n):G.t(q.n);
  // A route can change zones, so only promise equipment on this route.
  const offer=X.patrol(c);
  const next=(Math.floor(q.i/4)+1)*4;
  const tier=next%12===0?'Rare':'Uncommon';
  const gear=pay.quality?tier+' gear on completion':next<=z.q?tier+' gear on quest '+next:'';
  return '<div class="patrol">'+U.bar(done/14,e(title),done+' / 14')+
    '<div>Quest '+(q.i+1)+' of '+z.q+' · '+(pay.xp?n(pay.xp)+' XP · ':'')+U.money(pay.gold)+'</div>'+
    (offer?'<button class="reserveGear" data-a="sheet" data-v="commission">'+icon(offer.ids[offer.pick??0])+
      '<span>'+gear+'<small>'+(offer.pick==null?'Choose gear or roll':e(G.item(offer.ids[offer.pick]).n))+' ›</small></span></button>':
      gear?'<strong class="q'+(next%12===0?3:2)+'">'+gear+'</strong>':'')+'</div>';
};
const gatherSummary = t => (t.harvested || t.skipped) ?
  `<p class="lead">Gathering · ${n(t.harvested || 0)} harvested${t.skipped ? ' · '+n(t.skipped)+' unavailable' : ''}</p>` : '';
const localTrail = c => {
  const t = c.trip, g = t.gather;
  if (!g || t.phase !== 'work' || g.goal !== c.duty.goal) return '';
  const status = g.pin != null ? 'Heading toward '+(g.pin+1) : c.ph?.waiting ? 'Looking for an opening' :
    g.next != null ? 'Walking to '+(g.next+1) : 'Spot '+(g.index+1);
  return `<button class="roadBag" data-a="sheet" data-v="haul"><span>${e(g.resource)} · ${status}</span><b class="gold">Route ›</b></button>`;
};
const fieldMap = c => {
  const t = c.trip, g = t.gather, pos = X.gatherPosition(c);
  if (!pos || t.phase !== 'work') return '';
  const {sites} = X.field(g.place,g.resource);
  const point = p => (p.x+107)+','+(p.y+69);
  const path = g.history.map(i=>point(sites[i])).concat(point(pos));
  const aim = g.next == null ? pos : sites[g.next];
  return `<section class="gatherMap">
    <h3>${pn(at(g.place))} · ${e(g.resource)}</h3>
    <div class="gatherField">
      <svg aria-hidden="true" viewBox="0 0 214 138">
        <polyline points="${path.join(' ')}" fill="none" stroke="#80b5a0" stroke-width="1.5"/>
        <polyline points="${[pos,aim,...(g.pin==null?[]:[sites[g.pin]])].map(point).join(' ')}" fill="none" stroke="#ffd77a" stroke-dasharray="3 2" stroke-width="1.8"/>
        <circle cx="${pos.x+107}" cy="${pos.y+69}" r="6" fill="none" stroke="#fff3ce" stroke-width="2"/>
      </svg>
      ${sites.map((site,i)=>`<button data-a="gatherSpot" data-v="${i}" aria-label="Favor spot ${i+1}" aria-pressed="${g.pin===i}"
        class="${g.next===i?'destination':g.index===i&&g.next==null?'current':g.history.includes(i)?'visited':g.unavailable?.includes(i)?'empty':''}"
        style="left:${100*(site.x+107)/214}%;top:${100*(site.y+69)/138}%">${i+1}</button>`).join('')}
    </div>
    <p class="lead">${c.ph?.waiting?'The field is busy. Checking for an opening.':g.next!=null?'Walking to spot '+(g.next+1)+'.':'At spot '+(g.index+1)+'.'}
    ${g.pin!=null?'Next search near '+(g.pin+1)+'. Tap again for automatic.':'Tap a spot to steer the next search. Your hero skips busy spots automatically.'}</p>
    <small>Gold shows the planned route. Green marks recent stops. Dim spots were busy at the last search. Sites refill after ${U.dur(X.respawn)}.</small>
  </section>`;
};
U.acts.gatherSpot = (v,c) => {
  const g = c.trip?.gather;
  if (!g) return;
  return U.order('order',{orders:{gatherSpot:g.pin===+v?null:+v,place:g.place,resource:g.resource}});
};
const detourNote = d => d ? `<p class="note">After the defeat at ${pn(at(d.from))}, your Run order sent you to ${pn(at(d.to))} for this trip only.</p>` : '';
// Same departure sheet, road and report as a regular hunt. Loaned gear and
// objectives are scoped to a single trip and never enter the trading inventory.
// Start from a familiar inn. An order names a real destination, party,
// pack size and return condition. Reopening a report never restarts it.
const storyButton=c=>{
  const s=G.story(c);
  if(!s){
    const arc=G.frontier(c);
    return arc?U.btn('sheet','story',e(arc.title)+'<small>'+e(arc.body)+'</small>','alt'):'';
  }
  return U.btn('sheet','story',e(s.title)+'<small>'+e(s.solved?s.ending:s.next?G.t(s.next.q.n)+' · '+G.t(s.next.p.n):s.speaker)+'</small>','alt');
};
const nextInterception=(c,s)=>{
  if(!s?.found||s.index!==s.boss||!s.next||!X.parked(c)||c.act)return '';
  if(G.storyDuel(c,s.next.p.i))return U.btn('storyParty',s.next.p.i,'Plan the interception','cta');
  if(c.at!==s.home&&X.timetable(c,s.home))return '<p>Start the interception from '+pn(at(s.home))+
    '. Only heroes at that inn can join.</p>'+U.btn('storyTravel',s.home,'Review travel to '+pn(at(s.home)),'alt');
  return '<small>Finish the active hunt challenge first.</small>';
};
U.acts.storyTravel=i=>{U.f.flyq=G.t(at(+i).n);U.show('fly');};
U.sheets.story=(c,id)=>{
  const region=G.ZONE[id]?id:undefined;
  const s=G.story(c,region);
  if(!s){
    const arc=G.frontier(c,region);
    if(!arc)return U.head('No local lead');
    const choices=(arc.places||[arc.place]).map(at).filter(Boolean);
    return U.head(e(arc.title))+'<p>'+e(arc.body)+'</p><div class="note">'+e(arc.detail||'')+'</div>'+
      choices.map(p=>'<h3>'+pn(p)+'</h3><p>'+(G.risky(c,p.z)?'Contested · Enemy players can take your haul.':'Friendly ground')+'</p>'+
        (X.parked(c)&&!c.act?U.btn('storyRoute',p.i,'Review route · '+pn(p),'alt'):'')).join('');
  }
  const go=i=>at(c.at).z===s.zone&&!c.act&&X.parked(c)&&X.storyTrail(c,i)&&X.route(c,c.at,i,true)?
    U.btn('trail',i,'Ride to '+pn(at(i))+' · Lv '+at(i).lo+'–'+at(i).hi,'alt'):'';
  const patrol=(i,label)=>X.parked(c)&&!c.act&&X.companyStops(c).some(p=>p.i===i)?
    U.btn('storyParty',i,label,'cta'):'';
  const when=s.index===s.boss,place=s.next?.p;
  return U.head(e(s.title),e(s.speaker))+
    (s.solved?'<div class="note good">'+e(s.ending)+'</div>'+
      (s.supper?'<p>'+e(c.done.supper===1?s.supper[1]:s.supper[0])+'</p>'+
        (X.customer(c,'supper')?U.btn('companyWorkshop','','Open city work orders','alt'):''):''):
    '<div class="contract"><b>'+e(G.t(s.next?.q.n||'Next lead'))+'</b><p>'+e(s.entry[0])+'</p>'+
    (place?'<small>'+pn(place)+' · '+e(G.t(s.next.q.s.aim[0][1]))+' · '+e(s.next.q.s.leader)+'</small>':'<small>Keep training to pick up the trail.</small>')+'</div>'+
    (place?go(place.i)||U.btn('sheet','place:'+place.i,'Find '+pn(place)+' on the map','alt'):'')+
    (when?'<h3>'+(s.found?'What you learned':'Optional investigation')+'</h3><p>'+e(s.found?s.clue:s.lead+' You can also inspect the scouting shrine at '+G.t(at(s.site).n)+'.')+'</p>'+
      (s.found?nextInterception(c,s):
      go(s.site)+patrol(s.site,'Investigate · '+pn(at(s.site)))):''))+
    (s.index?'<h3>Field notes</h3>'+s.beats.slice(0,s.index).map(([_,line],i)=>'<div class="note"><b>'+e(G.t(G.ZONE[s.zone].qs[c.f][i].n))+'</b><p>'+e(line)+'</p></div>').reverse().join(''):'');
};
U.acts.innHero=id=>{U.f.company={...U.c.companyPlan,mate:id};U.show('company');};
U.acts.storyRoute=i=>{
  U.f.o={...U.c.duty,goal:'hunt',place:+i,quarry:G.frontier(U.c,at(+i).z)?.quarries?.[+i]??null,again:0};
  U.show('out',i);
};
U.acts.storyParty=i=>{U.f.company={...U.c.companyPlan,stop:+i};U.show('company');};

const companyPair=p=>p.mate?G.acct.chars.find(w=>w.id===p.mate):null;
const companyButton=c=>{
  const stops=X.companyStops(c),mastery=X.mastery(c,at(c.at).z);
  if(!stops.length&&!X.earnedSeat(c)&&!mastery?.done&&G.acct.chars.length===1)return '';
  return U.btn('sheet','company','Company patrol<small>'+(stops.length?'Give orders · '+(G.acct.chars.length>1?'Choose a partner':'Recruit a second hero'):
    X.earnedSeat(c)?'Return to a mastered hunting ground':!mastery?'Manage your company':mastery.done+' / '+mastery.need+' hunts mastered')+'</small>','alt');
};
const workshop=(w,c,travel)=>{
  const who=e(w.name)+' · '+pn(at(w.at)),j=w.job;
  const station=w===c||X.parked(w)&&G.hasAH(at(w.at));
  const order=c.stock?.maker===w.id?X.stockStatus(c):null;
  const status=travel?'On this trip':!X.parked(w)?'Away':station?'At the workshop':'Resting at the inn';
  let work='';
  if(j){
    const r=G.RECIPES[j.r],left=Math.max(0,j.t0+j.T*j.n-c.t);
    const customer=X.contracts.find(o=>o.key===(j.infirmary?'clinic':j.customer));
    work='<p>'+Math.min(j.n,Math.max(j.done,Math.floor((c.t-j.t0)/j.T)))+' / '+j.n+' '+e(G.t(r.n))+
      (customer?' for '+e(customer.name):'')+' · '+(left?(travel?'Pauses with ':'Home · ')+U.dur(left)+' left':'Ready')+'</p>';
  }
  const skills=station?['First Aid','Cooking','Alchemy'].filter(k=>w.prof[k]):[];
  return '<div class="note"><b>'+who+'</b><small> · '+status+'</small>'+work+
    (order?'<p>'+e(G.t(order.r.n))+' · '+G.count(c,order.r.n)+' / '+c.stock.target+' · '+e(order.status)+'</p>':'')+
    (skills.length?'<div class="btns">'+skills.map(k=>U.btn('companyCraft',w.id+':'+k,k+' '+w.prof[k].s,'alt')).join('')+'</div>':'')+'</div>';
};
const roster=(c,partner,departing)=>'<h3>Inn assignments</h3>'+
  G.acct.chars.map(w=>workshop(w,c,departing&&(w===c||w===partner))).join('')+
  U.btn('companyWorkshop','','Workshop & supplies'+(X.contracts.some(o=>X.customer(c,o.key))?' · City work orders':''),'alt');
// The desktop board reads the same draft and actual workshop clocks as the
// narrow sheet. A character on the road can inspect work but cannot assign it.
const companyMember=(c,w,travels,canPlan)=>{
  const index=Object.keys(G.RACES).indexOf(w.race)+(w.body==='female'?10:0);
  const issue=canPlan&&w!==c?X.companyIssue(c,w):'';
  const duty=travels?(w===c?'Captain':'Partner'):w.job?'Workshop':'At home';
  const location=travels&&c.trip?at(c.trip.at):at(w.at);
  const j=w.job,away=!!(c.trip&&travels),station=!c.trip&&!c.act&&X.parked(w)&&(w===c||G.hasAH(at(w.at)));
  let job='';
  if(j){
    const now=j.left??(away?c.trip.since:c.t),left=Math.max(0,j.t0+j.n*j.T-now);
    const ready=Math.min(j.n,Math.max(j.done,Math.floor((now-j.t0)/j.T)));
    const order=X.contracts.find(o=>o.key===(j.infirmary?'clinic':j.customer));
    job=U.bar(ready/j.n,e(G.t(G.RECIPES[j.r].n)),ready+' / '+j.n)+
      '<small>'+(order?e(order.name)+' · ':'')+(left?(away?'Paused · ':travels?'Pauses on departure · ':'')+U.dur(left)+' left':'Ready')+'</small>';
  }
  const skills=station?['First Aid','Cooking','Alchemy'].filter(k=>w.prof[k]):[];
  return '<article class="hqHero'+(travels?' hqGoing':'')+'">'+
    '<div class="hqIdentity"><span aria-hidden="true" class="faceTile" style="background-position:'+index%5*25+'% '+Math.floor(index/5)*100/3+'%"></span>'+
    '<div><b>'+U.nm(w.name)+'</b><small>Lv '+w.lvl+' '+e(G.CLASSES[w.cls].n)+' · '+pn(location)+'</small></div></div>'+
    '<div class="hqRole"><strong>'+duty+'</strong>'+
    (w!==c&&canPlan&&!issue?U.btn('companyMate',travels?'-':w.id,travels?'Leave at inn':'Bring along','alt'):'')+'</div>'+
    (issue?'<small>'+e(issue)+'</small>':'')+job+
    (skills.length?'<div class="hqTrades">'+skills.map(k=>U.btn('companyCraft',w.id+':'+k,k+' '+w.prof[k].s,'alt')).join('')+'</div>':'')+'</article>';
};
const companyBoard=(c,partner,canPlan,plan,controls='',load='')=>{
  const stock=!c.trip&&c.stock&&X.stockStatus(c),last=c.last?.company;
  const route=c.trip?.party?.chapter==='company'?at(c.trip.party.stop):at(c.at);
  return U.head('Company patrol')+'<div class="hq"><section><h3>'+G.emblem('soc')+' Company roster</h3>'+
    G.acct.chars.map(w=>companyMember(c,w,w===partner||w===c&&!!(canPlan||c.trip),canPlan)).join('')+
    (stock?'<div class="hqSupply"><b>'+e(G.t(stock.r.n))+' · '+G.count(c,stock.r.n)+' / '+c.stock.target+'</b><small>'+e(stock.status)+'</small></div>':'')+
    load+(!c.trip&&!c.act?U.btn('companyWorkshop','',X.contracts.some(o=>X.customer(c,o.key))?'Workshop & city orders':'Workshop & supplies','alt')+
      controls+U.btn('sheet','menu','Manage heroes','alt'):'')+
    '</section><section><h3>'+G.emblem('map')+' '+pn(route)+'</h3>'+plan+
    (last&&!c.trip?U.btn('sheet','report','Last patrol · '+e(last.reason)+' · '+last.count+' / '+last.limit,'alt'):'')+'</section></div>';
};
const companyInField=c=>{
  const t=c.trip,p=t?.party;
  if(p?.chapter!=='company')return companyBoard(c,null,false,'<p>Return to an inn to give new orders.</p>');
  const h=X.haul(c);
  return companyBoard(c,companyPair(p),false,companyAhead(c,t,p)+
    '<h4>Expedition</h4>'+U.bar(p.count/p.limit,'Packs cleared',p.count+' / '+p.limit)+
    '<p>'+t.kills+' kills · '+U.money(h.worth)+' carried · '+U.dur(c.t-t.since)+' away</p>'+
    '<p>Bandages left · '+((p.packed||0)-(p.used||0))+'<br>Potions left · '+((p.bottles||0)-(p.drank||0))+'</p>'+
    U.btn('sheet','haul','Review shared haul','alt')+
    (t.home1?'':U.btn('bank','walk',p.recall?'Returning after combat':'Return home','alt',!!p.recall))+
    '<small>New assignments open when the party reaches '+pn(at(t.base))+'.</small>');
};
U.sheets.company=c=>{
  const A=G.acct,stops=X.companyStops(c),p=U.f.company??={...c.companyPlan};
  const desktop=U.desktop?.active;
  if(!X.parked(c)||c.act)return desktop?companyInField(c):U.head('Company patrol')+'<p>Return to an inn to give new orders.</p>';
  const recruit=X.earnedSeat(c)&&X.slots(A)===1?U.btn('enlist','','Open your earned character slot','cta'):'';
  const create=A.chars.length<X.slots(A)?U.btn('newchar','','Create a companion','alt'):'';
  const controls=recruit+create+
    (recruit||create?'<p class="lead">Make a second hero of your faction. Win their first fight, return to this inn and switch back to your captain.</p>':'');
  const head=U.head('Company patrol',pn(at(c.at))+' · One expedition')+controls;
  if(!stops.length){
    const m=X.mastery(c,at(c.at).z);
    const learn=(m&&m.done<m.need?U.bar(m.done/m.need,'Local hunts',m.done+' / '+m.need):'')+
    '<p>Master a protected hunting ground, then start here or at another inn on that route.</p>'+
    A.chars.filter(w=>w!==c&&X.companyStops(w).length).map(w=>U.btn('swap',w.id,'Lead with '+e(w.name),'alt')).join('')+U.btn('sheet','fly','Travel','alt');
    return desktop?companyBoard(c,null,false,learn,controls):head+roster(c,null,false)+learn;
  }
  const pick=stops.find(s=>s.i===p.stop)||stops[0];
  p.stop=pick.i;p.size??=1;p.limit??=12;
  const choices=A.chars.filter(w=>w!==c),eligible=choices.filter(w=>!X.companyIssue(c,w));
  if(!eligible.some(w=>w.id===p.mate))p.mate=null;
  const partner=companyPair(p),s=G.story(c),duel=G.storyDuel(c,p.stop);
  const stock=c.bag.n_4105||0;
  p.linen??=0;p.focus??=0;p.potion??='';
  const prey=G.storyPrey(c,p.stop);
  const potions=Object.keys(c.bag).filter(X.companyPotion);
  if(p.potion&&!potions.includes(p.potion))potions.push(p.potion);
  const routes=stops.map(s=>[s.i,pn(s)+' · '+s.lo+'–'+s.hi]);
  const ground=
    (desktop?'':'<h3>Hunting ground</h3>')+chips('companyStop',p.stop,routes,0)+
    (s&&!s.found&&s.site===p.stop&&s.index<=s.boss&&!(desktop&&prey)?'<p class="note">'+e(s.lead)+'</p>':'');
  const tactics=
    (partner?'<h3>'+e(partner.name)+' · target priority</h3>'+chips('companyFocus',p.focus,[[0,'Class plan'],[1,duel?.healer?'Focus whistler':'Focus runners'],[2,'Assist captain']],0)+
      (p.focus===2?'<small>Attack your current target. Urgent healing comes first.</small>':p.focus===1&&duel?.healer?'<small>Target the whistler on interception, runners on patrol.</small>':''):'');
  const supplies=
    (stock||p.linen?'<h3>Linen bandages · '+stock+' stored</h3>'+chips('companyLinen',p.linen,[[0,'None'],[1,'Up to 1'],[4,'Up to 4']])+
      '<small>Pack '+Math.min(p.linen,stock)+'. After resting, treat the hero with the lowest health below 70%. One bandage per break.</small>':'')+
    (potions.length?'<h3>Shared potions · up to two</h3>'+chips('companyPotion',p.potion,[['','None'],...potions.map(id=>[id,e(G.t(id))+' × '+Math.min(2,G.loose(c,id))])],0)+
      '<small>Between packs, restore the lowest health or mana below 35% before using bandages. One potion per two minutes.</small>':'');
  const special=
    (prey?'<div class="contract"><b>'+e(G.t(prey[1]))+' · Lv '+prey[3]+'–'+prey[4]+'</b><p>'+(desktop?e(s.lead)+' Win one fight on orders to bring the clue home.':'Track this creature for one fight on orders. Win to bring the clue home. The leader waits for a separate trip.')+'</p>'+
      U.btn('sendCompany','investigate','Track '+e(G.t(prey[1])),'cta')+'</div><h3>Or patrol as usual</h3>':'')+
    (duel?'<div class="contract"><b>'+e(duel.next.q.s.leader)+'</b><p>'+e(duel.clue)+'</p><p>One fight. Engage on arrival within 45 seconds or return safely. Win for quest credit. A defeat ends the trip.</p>'+
      U.btn('sendCompany','story','Intercept '+e(duel.next.q.s.leader),'cta')+'</div><h3>Or patrol as usual</h3>':'');
  const limits=
    '<h3>Pull size</h3>'+chips('companySize',p.size,[[1,'Singles'],[2,'Pairs']])+
    '<h3>Return after</h3>'+chips('companyLimit',p.limit,[3,12,60,240].map(k=>[k,k+' packs']));
  const send=U.btn('sendCompany','','Send '+e(c.name)+(partner?' & '+e(partner.name):'')+' · '+p.limit+' packs','cta');
  if(desktop){
    const medicine=Math.min(p.linen,stock),bottles=p.potion?Math.min(2,G.loose(c,p.potion)):0;
    const packing=(medicine?medicine+' bandage'+(medicine>1?'s':''):'')+
      (bottles?(medicine?' · ':'')+bottles+' × '+e(G.t(p.potion)):'');
    const distance=at(c.at).to.find(([i])=>i===pick.i)[1];
    const patrol='<div class="hqRoute"><b>'+pn(pick)+'</b><small>Protected road · '+n(distance)+' yd each way · Lv '+pick.lo+'–'+pick.hi+'</small></div>'+
      ground+tactics+special+
      '<div class="hqLimits">'+limits+'</div>'+
      '<small>Orders skip bosses. Take control between packs. Defeat, retreat, a relic or full bags end the trip. '+e(c.name)+' keeps prior wins.'+(partner?' Split base kill XP. Switch with E.':'')+' Travellers pause crafting.</small>'+
      '<div class="hqDispatch"><small>'+ (packing||'No supplies packed')+' · '+(p.size===2?'Pairs':'Singles')+'</small>'+send+'</div>';
    return companyBoard(c,partner,true,patrol,controls,supplies?'<div class="hqLoad">'+supplies+'</div>':'');
  }
  return head+'<h3>Who travels with '+e(c.name)+'?</h3>'+
    chips('companyMate',p.mate||'-',[['-','Solo'],...eligible.map(w=>[w.id,e(w.name)+' · '+w.lvl+' '+e(G.CLASSES[w.cls].n)])],0)+
    choices.filter(w=>!eligible.includes(w)).map(w=>'<p class="lead">'+e(w.name)+' · '+e(X.companyIssue(c,w))+'</p>').join('')+
    (choices.length?U.btn('sheet','menu','Manage heroes','alt'):'')+
    roster(c,partner,true)+
    ground+tactics+supplies+special+limits+
    '<p class="note">The patrol fights while you’re away. Step in between packs'+(partner?' and tap either portrait to switch heroes. Split base kill XP. '+e(partner.name)+' receives their share at the inn.':'.')+
    ' '+e(c.name)+' keeps the haul. Patrols can uncover clues. They skip bosses.</p>'+
    '<p class="lead">Protected road · Return early on defeat, retreat, a relic or full bags. Keep prior wins. Deployed heroes pause crafting.</p>'+
    send;
};
Object.assign(U.acts,{
  enlist:async()=>{await U.order('recruit');U.toast('Room for your next hero');},
  companyMate:id=>{U.f.company.mate=id==='-'?null:id;},
  companyStop:v=>{U.f.company.stop=+v;},
  companySize:v=>{U.f.company.size=+v;},
  companyLimit:v=>{U.f.company.limit=+v;},
  companyCraft:v=>{
    const [id,skill]=v.split(':');
    U.f.pw=id;U.f.pr=skill;U.f.rf='all';
    if(U.desktop?.active)U.desktop.open('jobs');else U.acts.goto('chr:jobs');
  },
  companyPotion:v=>{U.f.company.potion=v;},
  companyWorkshop:()=>{U.f.pr=U.f.pw='';if(U.desktop?.active)U.desktop.open('jobs');else U.acts.goto('chr:jobs');},
  companyFocus:v=>{U.f.company.focus=+v;},
  companyLinen:v=>{U.f.company.linen=+v;},
  sendCompany:async v=>{
    await U.order('start',{company:{...U.f.company,...(v==='story'?{story:true}:v==='investigate'?{investigate:true}:{})}});
    if(U.desktop?.active){U.desktop.close('company');delete U.f.company;}else U.f={};
    U.close();U.tab='adv';U.sub.adv='now';
  }
});
const companyAhead=(c,t,p)=>{
  const w=companyPair(p),next=t.ahead?.m?.[0];
  const title=t.home1?p.reason||'Heading home':t.phase==='walk'?pn(at(p.stop)):next?e(G.t(next.n))+(p.size===2?' + 1':''):'Fighting under orders';
  return '<div class="ahead"><b class="gold">'+title+'</b><p>'+e(c.name)+(w?' & '+e(w.name):'')+' · '+p.count+' / '+p.limit+' packs</p>'+
    (next?U.btn('pull','company',p.takeNext?'Taking control shortly':p.count&&t.end-c.t>3?'Take next fight':'Take control · '+Math.ceil(t.end-c.t)+'s','cta',!!p.takeNext):'')+
    '<small>'+(t.home1?'Bringing the haul home':t.phase==='fight'?'Next pack follows your orders':p.story?'Engage or return safely':'Orders continue while away')+'</small></div>';
};
const companyReport=(c,p)=>'<div class="note"><b>'+e(p.reason)+' · '+pn(at(p.stop))+'</b><p>'+p.count+' / '+p.limit+' packs · '+(p.size===2?'Pairs':'Singles')+'</p>'+
  (p.finished?.map(line=>'<p>'+e(line)+'</p>').join('')||'')+
  (p.intercept?'<p>'+e(p.intercept)+'</p>':'')+
  (p.packed?'<p>Bandages · '+(p.used||0)+' used'+(p.partnerUsed?' ('+p.partnerUsed+' for '+e(p.name)+')':'')+' · '+(p.packed-(p.used||0))+' returned</p>':'')+
  (p.bottles?'<p>'+e(G.t(p.potion))+' · '+(p.drank||0)+' used'+(p.drinkers?' by '+e(p.drinkers.join(', ')):'')+' · '+(p.bottles-(p.drank||0))+' returned</p>':'')+
  (p.name&&p.focus?'<p>Priority · '+(p.focus===2?'Assist captain':p.intercept&&G.stories[at(p.stop).z]?.healer?'Focus whistler':'Focus runners')+'</p>':'')+
  (c.last.discovery?nextInterception(c,G.story(c)):'')+
  (p.name?'<p>'+e(p.name)+' earned '+p.shared+' XP'+(p.healed?' · '+Math.round(p.healed)+' healing':'')+'</p>':'')+
  (p.last?'<small>Last fight · '+e(G.t(p.last.mob))+' · '+p.last.secs+'s · '+Math.round(p.last.hp*100)+'% health'+(p.last.ally!=null?' / '+Math.round(p.last.ally*100)+'%':'')+'</small>':'')+
  '</div>'+(X.parked(c)&&!c.act?U.btn('sheet','company','Review orders','alt'):'');

const partyTitle = mode => ({switch:'Warrior & priest', warrior:'Warrior · Eda on orders', priest:'Priest · Warrior on orders', solo:'Warrior alone'})[mode];
const partyPlan = c => {
  const mode = U.f.partyMode || 'switch', stop = X.partyStop(c);
  if (!stop || c.trip) return U.head('Set out') + '<p>Return to the inn to plan a trip.</p>';
  return U.head('Set out with Eda', pn(at(c.at)) + ' → ' + pn(stop)) +
    '<p class="lead">The inn lends you a level 20 warrior kit. Eda, a priest, can take the healing role or put you in charge of it.</p>' +
    chips('partyRole', mode, [['switch','Switch freely'],['warrior','Warrior'],['priest','Priest'],['solo','Go alone']], 0) +
    '<div class="note"><b>'+partyTitle(mode)+'</b><p>' +
    (mode==='switch' ? 'Tap either portrait in a fight to take over. The other hero follows orders.' :
      mode==='solo' ? 'Try the same road on your own. Return here to bring Eda.' : 'Stay in one role for the whole trip. Your partner follows orders.') +
    '</p><p>Stop a lookout before he brings help.' + (mode==='solo' ? '' : ' Keep an eye out for a staff for Eda. Your orders take it home unless you choose the chapel.') + '</p></div>' +
    '<p class="lead">Practice trip · Only the borrowed party is at risk. No XP, loot or PvP. Your gear and orders stay at the inn.' +
    (c.job ? ' Your workshop job pauses until you return.' : '') + '</p>' +
    U.btn('partyStart', mode, 'Set out', 'cta') + U.btn('sheet','out','Plan a regular trip','alt');
};
const partyMoment = (c, f) => {
  const name = U.nm(c.name);
  if (f.outcome === 'death') return (f.hp <= 0 ? name : 'Eda') + ' fell. The party turned back.';
  if (f.outcome === 'retreat') return 'The party withdrew from the fight.';
  if (f.patrol) return 'The lookout called in ' + (f.patrol === 1 ? 'a guard.' : f.patrol + ' guards.');
  if (f.stopped) return (f.stopped==='p' ? 'Eda' : name) + ' stopped the lookout before help arrived.';
  return 'The road is clear.';
};
const partyAhead = c => {
  const t = c.trip, p = t.party;
  if(p.chapter==='company')return companyAhead(c,t,p);
  if (t.phase === 'walk') return '<div class="ahead"><b class="gold">'+(t.home1 ? 'Heading home' : partyTitle(p.mode))+'</b><p>' +
    (t.home1 ? (p.scout ? 'The rescued scout is with you.' : p.staff ? 'Eda carries the staff.' : 'Returning to the inn.') :
     'Watch for a wounded lookout and a hound.') + '</p></div>';
  if (t.phase === 'fight') return '<div class="ahead"><b>Following orders</b><p>The party is fighting.</p></div>';
  const chapel = p.chapter === 'chapel';
  return '<div class="ahead"><div><b class="gold">' + (chapel ? 'The chapel' : 'On the road') + '</b></div><p>' +
    (chapel ? 'The keeper guards a trapped scout. Stop the lookout or face the patrol. Defeat costs Eda the staff.' :
    'The lookout is running for help. Catch him before the patrol arrives.') + '</p><div class="btns fill">' +
    (chapel ? U.btn('bank','walk','Take staff home','cta') : '') +
    U.btn('pull', p.chapter, chapel ? 'Enter chapel' : 'Attack', chapel ? 'alt' : 'cta') + '</div>' +
    '<small>' + (chapel ? 'Orders take the staff home.' : 'Your orders will fight if you step away.') + '</small></div>';
};
const partyBag = p => p.chapter==='company'?'Shared haul':p.staff ? 'Staff of First Light' : 'Borrowed kit';
const partyReport = (c, L, p) => {
  const last = p.fights.at(-1);
  return U.head(p.scout ? 'The scout is safe' : p.outcome==='death' ? 'The party fell' : p.outcome==='retreat' ? 'Back from the fight' : 'Back at the inn',
      pn(at(p.stop)) + ' · ' + U.dur(L.sec)) +
    '<p class="lead">' + (last ? partyMoment(c,last) : 'You turned back before the first fight.') + '</p>' +
    (p.staff ? '<div class="note">Eda brought the Staff of First Light home.' + (p.scout ? ' The scout returned with you.' : ' The scout waits for another trip.') + '</div>' :
    p.fights.length>1 ? '<div class="note">The staff was lost at the chapel.</div>' : '') +
    p.fights.map(f => '<h3>'+(f.chapter==='road' ? 'Lookout on the road' : 'Chapel keeper') + ' · ' + f.secs + 's</h3>' +
      (f!==last ? '<p>'+partyMoment(c,f)+'</p>' : '') +
      (f.blow ? '<p>Crushing Blow hit '+(f.blow.on==='p' ? 'Eda' : U.nm(c.name))+' for '+n(f.blow.amount)+'.</p>' : '') +
      (f.healed ? '<p>Eda restored '+n(Math.round(f.healed))+' health to '+U.nm(c.name)+'.</p>' : '') +
      '<small>Warrior '+pctOf(f.hp)+' health'+(f.allyHp!=null ? ' · Priest '+pctOf(f.allyHp)+' health, '+pctOf(f.mana)+' mana' : '')+'</small>').join('') +
    '<p class="lead">Practice trip · No XP, items or gold changed hands. Your hero and equipment are safe.</p>' +
    U.btn('partyPlan','','Try another role','alt') + U.btn('close','','Back to the inn');
};

// Local exploration. Keep the pad mounted while moving so pointer capture
// survives normal Road repaints. Only the arrow, ranges and action change.
const fieldSymbols = {
  sign:'<path d="M-1 7V-8M-6-6H5L8-3 5 0H-6Z" stroke-width="2" stroke="currentColor" fill="currentColor"/>',
  scout:'<path d="M0-8 6 0 0 8-6 0Z" fill="currentColor"/><path d="M0-4 2 0 0 4-2 0Z" fill="#10383b"/>',
  quarry:'<path d="M-8-6-2-3 0-4 2-3 8-6 6 2 0 7-6 2Z" fill="currentColor"/><path d="M-4 0-1 1M4 0 1 1" stroke="#310e10" stroke-width="2"/>'
};
// North-up, player-centred. Roads and destinations use world metres while
// encounter points and visible peers are relative to the current wild stop.
const roamMini = points => `<button type="button" data-a="fieldAtlas" class="roamMini" aria-label="Open world map">
  <canvas width="336" height="336"></canvas>
  <svg viewBox="0 0 112 112" aria-hidden="true">
    ${points.map(({kind})=>`<g data-point="${kind}" class="field-${kind}"><circle r="10" fill="#061416" stroke="currentColor"/>${fieldSymbols[kind]}</g>`).join('')}
    <path id="fieldHero" d="M0 7-5-5 0-3 5-5Z" fill="white" stroke="#142023" stroke-width="1.4"/>
    <text x="9" y="12" text-anchor="middle" fill="#ffdf9d" font-size="11">N</text>
  </svg>
  <span>Map ›</span>
</button>`;
const fieldText = (el,text) => { if (el.textContent!==text) el.textContent=text; };
const rangeText = d => d<.01 ? '0m' : d>=1000 ? (d/1000).toFixed(1)+'km' : Math.ceil(d)+'m';
const bearing = (x,z) => '↑↗→↘↓↙←↖'[(Math.round(Math.atan2(x,-z)*4/Math.PI)+8)%8];
// Wildlife competes with the local pack for one threat readout. Select by
// distance to contact, not by distance to the wilderness stop or pack leader.
const withdrawing = (c,s) => c.trip.roam?.withdrew===(s.id??'primary')||c.trip.roam?.evaded?.includes(s.id??'primary')||false;
function fieldSight(c,pos) {
  const pack=X.visiblePack(c), senses=X.senses(c,pack.m), battles=pack.battle?[pack.battle]:[];
  for (const animal of X.neighbors(c,pos)) {
    if (animal.battle) battles.push(animal.battle);
    else senses.push(animal);
  }
  const distance=p=>Math.hypot(p.x-pos.x,p.z-pos.z);
  let gap=Infinity, threat, mob, extra=0, battle, fighting=Infinity;
  let safe=false;
  senses.forEach((s,i)=>{
    const d=distance(s)-s.radius;
    const ignored=withdrawing(c,s);
    // A creature the player has just escaped never obscures a live threat.
    if (threat && (safe===ignored ? d>=gap : ignored ? gap<=26 : d>26)) return;
    safe=ignored;
    gap=d; threat=s; mob=pack.m[i]||s;
    extra=i<pack.m.length?pack.m.length-1:0;
  });
  for (const b of battles) {
    const d=distance(b.mob);
    if (d<fighting) { battle=b; fighting=d; }
  }
  const focus=gap<=26 ? threat : battle?.mob || (pack.returns ? null : threat);
  return {senses,battles,focus,mob,extra,battle,gap,threat,safe,returns:pack.returns};
}
function fieldChart(c,pos,hud,{senses,battles,focus,battle}) {
  const id=c.trip.at, o=X.origin(id), land=X.land(id), x=o.x+pos.x, z=o.z+pos.z;
  const canvas=hud.querySelector('canvas'), ctx=canvas.getContext('2d');
  const walking=!c.trip.roam, pin=walking?c.trip.to:U.fieldPin(c), last=canvas.chart, now=performance.now(), target=battle?.hero.id;
  // Stationary players still see peer movement without repainting every frame.
  if (last && last.x===x && last.z===z && last.pin===pin && last.target===target && last.senses===senses.length && last.ignored===c.trip.roam?.withdrew && now-last.time<100) return last;
  let inn, goal, home=Infinity, away=Infinity;
  for (const s of land.sites) {
    const d=Math.hypot(s.x-x,s.z-z), p=at(s.id);
    if (d<home && G.isInn(p) && G.welcome(c,p)) { inn=s; home=d; }
    if (pin!=null ? s.id===pin : s.id!==id && p.k==='wild' && d<away) { goal=s; away=d; }
  }
  // Zoom out between settlements, back in as landmarks come into reach.
  const nearby=focus?Math.hypot(focus.x-pos.x,focus.z-pos.z):Infinity;
  const cave=G.hollows?.level(id,pos.x);
  const radius=cave?46:Math.max(25,Math.min(380,home+8,Math.hypot(pos.x,pos.z-5)+8,nearby*1.5+8)), k=56/radius;
  ctx.setTransform(3,0,0,3,168,168);
  ctx.fillStyle=cave?'#13131e':'#20392f';ctx.fillRect(-56,-56,112,112);
  if(cave){
    const px=u=>(u+cave.base-pos.x)*k,pz=v=>(v-pos.z)*k;
    ctx.strokeStyle=ctx.fillStyle='#605151';ctx.lineCap='round';
    for(const [i,j,r] of cave.links){
      const [a,b]=cave.rooms[i],[u,v]=cave.rooms[j];
      ctx.beginPath();ctx.lineWidth=2*r*k;ctx.moveTo(px(a),pz(b));ctx.lineTo(px(u),pz(v));ctx.stroke();
    }
    for(const [u,v,r] of cave.rooms){ctx.beginPath();ctx.arc(px(u),pz(v),r*k,0,Math.PI*2);ctx.fill();}
    ctx.fillStyle='#80eafa';
    for(const [u,v] of cave.portals)ctx.fillRect(px(u)-3,pz(v)-3,6,6);
    const [u,v]=cave.chest;
    ctx.fillStyle='#ffc150';
    if(G.hollows.treasure(c,cave))ctx.fillRect(px(u)-2,pz(v)-2,4,4);
  }else if(G.hollows&&o.world===G.hollows.origin.world){
    const H=G.hollows,dx=H.origin.x-x,dz=H.origin.z-z;
    ctx.fillStyle='#357f96';
    for(let z=76;z<=127;z++){
      const {x,r}=H.brook(z);
      ctx.fillRect((dx+x-r)*k,(dz+z-.5)*k,2*r*k,k+.5);
    }
    ctx.fillStyle='#ca945f';
    for(const b of H.bridges)ctx.fillRect((dx+b.x-5)*k,(dz+b.z-1.55)*k,10*k,3.1*k);
    ctx.fillStyle='#357f96';
    for(const w of H.water){
      ctx.beginPath();ctx.ellipse((dx+w.x)*k,(dz+w.z)*k,w.a*k,w.b*k,0,0,Math.PI*2);ctx.fill();
    }
    ctx.fillStyle='#ffd288';ctx.fillRect((dx+H.door.x)*k-3,(dz+H.door.z)*k-3,6,6);
  }
  if(!cave){
    ctx.fillStyle='#357f96';
    for(const w of G.startWater?.landmarks||[]){
      if(w.world!==o.world||!w.rim||Math.hypot(w.x-x,w.z-z)>radius+100)continue;
      ctx.beginPath();
      for(const [a,b] of w.rim)ctx.lineTo((a-x)*k,(b-z)*k);
      ctx.closePath();ctx.fill();
    }
    ctx.fillStyle='#ffd288';
    for(const h of G.hollows?.caves||[]){
      if(h.origin.world===o.world&&h.site!==G.hollows.site)
        ctx.fillRect((h.origin.x+h.door.x-x)*k-3,(h.origin.z+h.door.z-z)*k-3,6,6);
    }
  }
  ctx.beginPath();
  for (const r of land.roads) {
    if (Math.min(r.x,r.bx)>x+radius || Math.max(r.x,r.bx)<x-radius ||
        Math.min(r.z,r.bz)>z+radius || Math.max(r.z,r.bz)<z-radius) continue;
    ctx.moveTo((r.x-x)*k,(r.z-z)*k);ctx.lineTo((r.bx-x)*k,(r.bz-z)*k);
  }
  ctx.lineWidth=4;ctx.strokeStyle='#725836';ctx.stroke();
  ctx.lineWidth=2;ctx.strokeStyle='#d6b577';ctx.stroke();
  const approach=walking && c.trip.approach && c.t<c.trip.from+c.trip.approach.sec;
  const join=walking&&c.trip.approach,jx=join?.jx??0,jz=join?.jz??5;
  if(join?.stop){
    goal={id,x:o.x+jx,z:o.z+jz};away=Math.hypot(goal.x-x,goal.z-z);
  }
  if (walking && goal) {
    // Follow the same approach to the road as the moving actor.
    ctx.beginPath();ctx.moveTo(0,0);
    const line=(u,v)=>ctx.lineTo((u-x)*k,(v-z)*k);
    if(approach&&join.returnTo!=null)G.road.trace(join.returnTo,id,1-pos.progress,line);
    else if(approach)line(o.x+jx,o.z+jz);
    if(!join?.stop&&G.road.path(id,c.trip.to))
      G.road.trace(id,c.trip.to,approach?join.u||0:pos.progress||0,line);
    else line(goal.x,goal.z);
    ctx.strokeStyle='#7ffae7';ctx.lineWidth=2.5;ctx.stroke();
  }
  for (const s of land.sites) {
    const u=(s.x-x)*k, v=(s.z-z)*k;
    if (Math.max(Math.abs(u),Math.abs(v))>56) continue;
    const p=at(s.id);
    if (G.isInn(p)) {
      ctx.fillStyle=G.welcome(c,p)?'#ffda88':'#e47b6a';
      ctx.beginPath();ctx.moveTo(u-5,v+4);ctx.lineTo(u-5,v-2);ctx.lineTo(u,v-6);
      ctx.lineTo(u+5,v-2);ctx.lineTo(u+5,v+4);ctx.fill();
    } else { ctx.fillStyle='#ebe2c4';ctx.fillRect(u-2,v-2,4,4); }
  }
  if(!walking){
    const tracked=G.shrine.target(c,pos),b=hud.querySelector('[data-a=clearTrack]');
    b.hidden=!tracked;
    if(tracked){
      const dx=tracked.x-pos.x,dz=tracked.z-pos.z;
      fieldText(b,bearing(dx,dz)+' '+tracked.name.split(' · ')[0]+' · '+rangeText(Math.hypot(dx,dz))+' ×');
      const scale=Math.min(k,48/Math.max(.01,Math.hypot(dx,dz)));
      ctx.beginPath();ctx.arc(dx*scale,dz*scale,5,0,Math.PI*2);ctx.strokeStyle='#fff399';ctx.lineWidth=2;ctx.stroke();
    }
    for(const site of G.fieldDetails.nodes(c,pos,Math.min(65,radius)))if(site.available){
      const dx=(site.x-pos.x)*k,dz=(site.z-pos.z)*k;
      ctx.fillStyle='#aaffba';ctx.fillRect(dx-1.6,dz-1.6,3.2,3.2);
    }
  }
  if(!walking){
    const district=G.cities?.local(c,pos);
    if(district){
      ctx.strokeStyle='#9c825c';
      for(const {points,width} of G.cities.streets(district.town)){
        ctx.beginPath();ctx.lineWidth=k*width;
        for(const p of points)ctx.lineTo((p.x-district.x)*k,(p.z-district.z)*k);
        ctx.stroke();
      }
      for(const h of district.town.lots){
        ctx.fillStyle=h.i<5?'#b88e5b':'#685947';
        ctx.fillRect((h.x-h.a-district.x)*k,(h.z-h.b-district.z)*k,h.a*2*k,h.b*2*k);
      }
      for(const d of district.town.doors){
        ctx.fillStyle='#ffe397';ctx.fillRect((d.x-district.x)*k-1.5,(d.z-district.z)*k-1.5,3,3);
      }
    }
    const pier=X.pier(c,pos);
    if(pier){
      ctx.fillStyle='#6cdbea';
      ctx.fillRect((pier.x-pos.x)*k-3,(pier.z-pos.z)*k-3,6,6);
    }
  }
  // Dots mark sightings. The distance at which a creature attacks is hidden.
  for (const m of senses) {
    const u=(m.x-pos.x)*k, v=(m.z-pos.z)*k;
    if (m!==focus) {
      ctx.fillStyle='#ff9379';ctx.beginPath();ctx.arc(u,v,2,0,Math.PI*2);ctx.fill();
    }
  }
  for (const peer of G.explore.peers(c)) {
    if (battles.some(b=>b.hero.id===peer.id)) continue;
    ctx.beginPath();ctx.arc((peer.x-pos.x)*k,(peer.z-pos.z)*k,3,0,Math.PI*2);
    ctx.fillStyle='#a3c9ff';ctx.fill();ctx.lineWidth=1;ctx.strokeStyle='#152638';ctx.stroke();
  }
  for (const {hero:h,mob:m} of battles) {
    ctx.beginPath();ctx.moveTo((h.x-pos.x)*k,(h.z-pos.z)*k);
    ctx.lineTo((m.x-pos.x)*k,(m.z-pos.z)*k);ctx.strokeStyle='#ffe7ad';ctx.stroke();
    ctx.beginPath();ctx.arc((h.x-pos.x)*k,(h.z-pos.z)*k,3.5,0,Math.PI*2);
    ctx.fillStyle='#97caff';ctx.fill();
    ctx.beginPath();ctx.arc((m.x-pos.x)*k,(m.z-pos.z)*k,3,0,Math.PI*2);
    ctx.fillStyle='#ff9379';ctx.fill();
  }
  for (const [type,s,d] of [['inn',inn,home],['goal',goal,away]]) {
    const row=hud.querySelector('[data-nav="'+type+'"]');
    if (walking && type==='inn') continue;
    row.hidden=!s || !walking && type==='goal' && s===inn;
    if (row.hidden) continue;
    const dx=approach?jx-pos.x:s.x-x, dz=approach?jz-pos.z:s.z-z;
    const metres=approach?Math.hypot(dx,dz)+Math.hypot(s.x-o.x-jx,s.z-o.z-jz):d;
    fieldText(row.children[0],bearing(dx,dz));
    fieldText(row.children[1],join?.stop?'Nearest road':(walking?'':type==='inn'?'Inn · ':pin!=null?'Pin · ':'')+G.t(at(s.id).n));
    fieldText(row.children[2],rangeText(metres));
    const angle=Math.atan2(s.x-x,z-s.z), r=Math.min(48,d*k);
    ctx.save();ctx.rotate(angle);ctx.translate(0,-r);
    ctx.fillStyle=type==='inn'?'#ffda88':'#7ffae7';
    if (d*k>48) {
      ctx.beginPath();ctx.moveTo(0,-5);ctx.lineTo(5,4);ctx.lineTo(-5,4);ctx.fill();
    } else if (type==='goal') {
      ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,6,0,Math.PI*2);ctx.stroke();
    }
    ctx.restore();
  }
  canvas.chart={x,z,pin,target,senses:senses.length,ignored:c.trip.roam?.withdrew,time:now,k,inn:home<=5?inn:null};
  return canvas.chart;
}
const quarryName = (foe,extra) => G.t(foe.n)+' · '+foe.lvl+(extra?' +'+extra:'');
const respawn = (c,returns) => {
  const seconds=Math.ceil(returns/1000-c.t);
  return seconds>0 ? 'Returns in '+seconds+'s' : 'Returning';
};
const fieldVitals = () => '<span><bdi></bdi><b></b><i></i></span>';
function battleVitals(el,fighter,label) {
  const hp=Math.max(0,Math.min(100,Math.ceil(100*fighter.hp/Math.max(1,fighter.max))));
  fieldText(el.children[0],label);
  fieldText(el.children[1],hp+'%');
  el.children[2].style.transform='scaleX('+hp/100+')';
}
// Count only time the touch instructions can actually be read. Keep threat
// and withdrawal messages independent of the one-time movement lesson.
const drags=new Set();
U.learnDrag=kind=>drags.add(kind);
let lessonTime=0,lessonLast=0;
try{if(localStorage.getItem('sherwood.fieldControls'))lessonTime=14;}catch{}
function teachMovement(hud,pos,visible){
  const tip=hud.querySelector('#fieldGuide span'),now=performance.now();
  hud.querySelector('[data-a=stopRun]').hidden=!pos.run;
  if(lessonTime<14&&visible&&!document.hidden&&!U.sheet&&!G.shrine?.active&&
      matchMedia('(pointer:coarse),(max-width:899px)').matches){
    if(lessonLast)lessonTime+=Math.min(.25,(now-lessonLast)/1000);
    if(drags.size===2)lessonTime=Math.max(lessonTime,8);
    if(lessonTime>=14){
      try{localStorage.setItem('sherwood.fieldControls','1');}catch{}
    }
    lessonLast=now;
  }else lessonLast=0;
  tip.hidden=lessonTime>=14||!!pos.run;
  if(!tip.hidden&&lessonTime>=8)fieldText(tip,'Hold the ground to autorun · Tap to stop');
}
function updateThreat(c,hud,{focus,mob,extra,battle,gap,threat,safe,returns}) {
  const quarry=hud.querySelector('.fieldKey .field-quarry');
  const name=focus && focus===threat ? quarryName(mob,extra) : battle?'In combat':returns?respawn(c,returns):'No sighting';
  quarry.classList.toggle('alert',gap<=7 && !safe);
  fieldText(quarry.children[1],name);
  const report=hud.querySelector('.fieldBattle');
  if (!battle && !report.hidden) {
    for (const el of report.children) {
      fieldText(el.children[0],'');
      fieldText(el.children[1],'');
      el.children[2].style.transform='';
    }
  }
  report.hidden=!battle;
  if (battle) {
    battleVitals(report.children[0],battle.hero,battle.hero.name);
    battleVitals(report.children[1],battle.mob,G.t(battle.mob.n));
  }
  const guide=hud.querySelector('#fieldGuide'), risk=guide.lastElementChild;
  guide.hidden=!!battle && gap>26;
  risk.hidden=gap>26;
  if (risk.hidden) return;
  risk.classList.toggle('safe',safe);
  const target=G.explore.view(c)?.target;
  const warning=c.st.kills||target&&!target.site?'Hostile':
    G.road.fieldTarget(c,'primary')?.options.length?'Select a creature to attack':'Approach to start a fight';
  fieldText(risk,safe?'Move clear to fight again':warning);
}
U.sheets.district=c=>{
  const here=G.cities.local(c);
  if(!here)return U.head('Outside the city');
  const {town,x,z}=here;
  const tracks=G.cities.streets(town);
  const chart='<svg viewBox="-51 -51 102 102" style="display:block;width:100%;max-height:27dvh;background:#132523;border:1px solid #665737" aria-label="City streets">'+
    tracks.map(({points,width})=>'<polyline stroke="#876e48" stroke-width="'+width+'" fill="none" points="'+points.map(p=>p.x+','+p.z).join(' ')+'"/>').join('')+
    town.lots.map(h=>'<rect x="'+(h.x-h.a)+'" y="'+(h.z-h.b)+'" width="'+2*h.a+'" height="'+2*h.b+'" rx="1" fill="'+(h.i<5?'#bd8347':'#514536')+'" stroke="#dfbe78" stroke-width=".3"/>').join('')+
    town.doors.map(d=>'<text x="'+town.lots[d.i].x+'" y="'+(town.lots[d.i].z+1.6)+'" text-anchor="middle" fill="#100f0a" font-size="5" font-weight="bold">'+(d.i+1)+'</text>').join('')+
    '<circle cx="'+x+'" cy="'+z+'" r="1.9" fill="#93ffed" stroke="#10221f" stroke-width=".5"/></svg>';
  return U.head(pn(at(town.id)),town.ward+' · '+town.square)+chart+
    '<p class="lead">Choose a door to walk there. Steer to take over. Entering banks your haul.</p>'+
    town.doors.map(d=>U.btn('street',d.i,(d.i+1)+' · '+d.name+' · '+Math.ceil(Math.hypot(x-d.x,z-d.z))+' m','alt')).join('');
};
U.exploreHUD = c => {
  const t=c.trip, p=at(t.at), points=X.roamPoints(c);
  const region=G.story(c)||G.frontier(c);
  const names={sign:'Signpost',scout:'Shrine',quarry:''};
  const use=(kind,a,v,label)=>`<button type="button" class="btn cta" data-site="${kind}" data-a="${a}" data-v="${v}" hidden>
    <span>${label}</span>${U.shortcuts?'<kbd>E</kbd>':''}</button>`;
  return `<div id="fieldPad" aria-hidden="true"></div>
    <div id="fieldHUD">
      <header><small>${e(zone(p.z))}${G.risky(c,p.z)?' · Contested':''}</small><h2>${pn(p)}</h2>
        ${region&&!region.solved?'<button type="button" class="fieldStory" data-a="sheet" data-v="story">'+e(G.t(region.next?.q.n||region.title))+' ›</button>':''}
        <div class="fieldLife"><i id="mehp"></i><b id="currentHP"></b></div>
        <button type="button" data-a="clearTrack" aria-label="Stop tracking" hidden></button>
        <div class="fieldNav"><div data-nav="inn"><b></b><span></span><b></b></div><div data-nav="goal"><b></b><span></span><b></b></div></div>
      </header>
      ${roamMini(points)}
      <div class="fieldDock">
        <div id="fieldTarget" hidden>
          <i aria-hidden="true">▼</i><b></b>
          <button type="button" class="btn cta" data-a="fireField"></button>
          <button type="button" data-a="clearField" aria-label="Clear target">×</button>
        </div>
        <div class="fieldKey">${points.map(({kind})=>`<span class="field-${kind}"><svg viewBox="-9 -9 18 18" aria-hidden="true">${fieldSymbols[kind]}</svg>
          <span>${names[kind]}</span><b data-range="${kind}"></b></span>`).join('')}</div>
        <div class="fieldBar">
          <button class="fieldBack" type="button" data-a="roam" data-v="leave" aria-label="Back to Road">‹ Road</button>
          <button class="fieldBack" data-a="sheet" data-v="district" hidden>City guide</button>
          <button class="fieldBack" type="button" data-a="stopRun" hidden>Stop run</button>
          <div class="fieldActions">
            <div class="fieldStatus">
              <small id="fieldGuide"><span>Left drag moves · Right drag looks</span><span><kbd>WASD</kbd> or click to move <kbd>Tab</kbd> cycle <kbd>Space</kbd> target or use</span><strong hidden></strong></small>
            </div>
            <div class="fieldBattle" hidden>${fieldVitals()}${fieldVitals()}</div>
            ${use('service','roam','service','Enter')}
            ${use('board','roam','board','Board ferry')}
            ${use('inn','roam','','')}
            ${use('sign','sheet','waypost','Choose a road')}
            ${use('passage','roam','passage','Enter')}
            ${use('node','roam','','Gather')}
            ${use('scout','roam','scout','Scouting shrine')}
          </div>
        </div>
      </div>
    </div>`;
};
// Targeting may reach beyond interaction range. Only the matching live
// HUD action can be used, including its tool, cooldown and docking checks.
U.fieldSites = (c,pos) => {
  const sites=[],id=c.trip.at,o=X.origin(id),district=G.cities?.local(c,pos),H=G.hollows;
  const add=(site,name,x,z,height,key=site,offsetX=0,offsetZ=0)=>{
    const distance=Math.hypot(x-pos.x,z-pos.z);
    if(distance<=40)sites.push({site,name,x,z,height,id:key,distance,offsetX,offsetZ});
  };
  // Land places the sign and shrine just beyond their approach points.
  if(at(id).k==='wild')for(const p of X.roamPoints(c)){
    if(p.kind==='sign')add('sign','Signpost',p.x,p.z,3.2,p.kind,1.04,-.5);
    if(p.kind==='scout')add('scout','Scouting shrine',p.x,p.z,2.6,p.kind,0,-1.55);
  }
  for(const n of G.fieldDetails.nodes(c,pos,40)){
    if(n.available&&n.place===id)add('node',n.name,n.x,n.z,1.2,'harvest:'+n.id);
  }
  if(district){
    const {town,x,z}=district;
    if(G.welcome(c,at(town.id)))for(const d of town.doors)
      add('service',d.name,pos.x-x+d.x,pos.z-z+d.z,2.2,'service:'+town.id+':'+d.i);
  }else for(const s of X.land(id).sites){
    const p=at(s.id);
    if(G.isInn(p)&&p.k!=='city'&&G.welcome(c,p))add('inn',G.t(p.n),s.x-o.x,s.z-o.z,3,'inn:'+s.id);
  }
  const pier=X.pier(c,pos);
  if(pier)add('board','Ferry',pier.x,pier.z,1.5);
  const mouth=H?.bySite?.(id);
  if(mouth){
    const l=H.level(id,pos.x);
    const points=l?[...l.portals,l.chest]:[[mouth.door.x,mouth.door.z]];
    for(const [u,z] of points){
      const x=u+(l?.base||0),a=H.action(c,{x,z});
      if(a)add('passage',a.label,x,z,1.8,'passage:'+a.label);
    }
  }
  return sites;
};
U.updateExplore = (c,pos) => {
  const hero=document.getElementById('fieldHero');
  if (!hero || !pos || !c.trip?.roam) return;
  hero.setAttribute('transform',`translate(56 56) rotate(${-pos.yaw*180/Math.PI})`);
  const hud=document.getElementById('fieldHUD'), sight=fieldSight(c,pos);
  const {k,inn}=fieldChart(c,pos,hud,sight);
  updateThreat(c,hud,sight);
  let near='';
  for (const point of X.roamPoints(c)) {
    const kind=point.kind, quarry=kind==='quarry', {x,z}=quarry && sight.focus ? sight.focus : point;
    const dx=x-pos.x,dz=z-pos.z,d=Math.hypot(dx,dz), taken=quarry&&!sight.focus;
    const tag=hud.querySelector('[data-range="'+kind+'"]'), marker=hud.querySelector('[data-point="'+kind+'"]');
    if (!tag || !marker) continue;

    fieldText(tag,taken?'':(d*k>49 ? bearing(dx,dz) : '')+rangeText(d));
    marker.style.display=taken || d*k>55 ? 'none' : '';
    marker.setAttribute('transform',`translate(${56+dx*k} ${56+dz*k}) scale(${quarry ? .56 : .8})`);
    if (kind!=='quarry' && d<=3) near=kind;
  }
  if (inn) {
    near='inn';
    const b=hud.querySelector('[data-site=inn]');
    b.dataset.v='inn:'+inn.id;
    fieldText(b.firstElementChild,'Enter '+G.t(at(inn.id).n));
  }
  if(!near){
    const site=G.fieldDetails.nodes(c,pos,3).find(s=>s.available&&s.place===c.trip.at);
    if(site){
      near='node';
      const b=hud.querySelector('[data-site=node]'),h=c.trip.roam.harvest;
      const gathering=h?.id===site.id&&h.cycle===site.slot?.start,wait=Math.ceil(((gathering?h.end:c.harvestReady)||0)-c.t);
      b.dataset.v='harvest:'+site.id;
      b.disabled=!site.trained||!!site.missing||wait>0;
      fieldText(b.firstElementChild,!site.trained?site.name+' · Requires '+site.profession+' '+site.skill:site.missing?'Requires '+site.missing:
        wait>0?(gathering?'Gathering':'Ready in')+' '+wait+'s':(gathering?'Collect ':'Gather ')+site.name);
    }
  }
  const pier=X.pier(c,pos),atPier=pier&&pier.d<14;
  const title=hud.querySelector('header h2');
  if(atPier||hud.dataset.pier){
    fieldText(title,atPier?G.t(at(pier.id).n)+' · Pier':G.t(at(c.trip.at).n));
    if(atPier)hud.dataset.pier='1';
    else delete hud.dataset.pier;
    for(const b of hud.querySelectorAll('.field-sign,.field-scout'))b.style.display=atPier?'none':'';
  }
  if(pier){
    const name=G.t(at(pier.to).n),seconds=Math.ceil((pier.docked?pier.leg.t0:pier.leg.board)-c.t);
    const row=hud.querySelector('[data-nav=goal]');
    if(U.fieldPin(c)==null){
      row.hidden=false;
      fieldText(row.children[0],bearing(pier.x-pos.x,pier.z-pos.z));
      fieldText(row.children[1],'Pier · '+(pier.docked?'Leaves in ':'Docks in ')+seconds+'s');
      fieldText(row.children[2],rangeText(pier.d));
    }
    if(pier.d<=1.45){
      near='board';
      const b=hud.querySelector('[data-site=board]');
      b.disabled=!pier.docked;
      fieldText(b.firstElementChild,(pier.docked?'Board · ':'Waiting · ')+name+' · '+seconds+'s'+(G.online?' · Deck PvP':''));
    }
  }
  const district=G.cities?.local(c,pos),directory=hud.querySelector('[data-v=district]');
  if(directory)directory.hidden=!district;
  if(district){
    const {town,door,x,z}=district;
    const friendly=G.welcome(c,at(town.id));
    if(near==='inn'&&!door)near='';
    hud.querySelector('[data-nav=inn]').hidden=true;
    fieldText(title,G.t(at(town.id).n));
    fieldText(hud.querySelector('header small'),town.ward+' · '+town.square);
    hud.dataset.city=town.id;
    hud.querySelector('.fieldKey').style.display=sight.gap<14?'':'none';
    if(door&&friendly){
      near='service';
      const b=hud.querySelector('[data-site=service]');
      b.dataset.target='service:'+town.id+':'+door.i;
      fieldText(b.firstElementChild,door.i===0?'Enter inn':door.name);
    }
    if(U.fieldPin(c)==null){
      const row=hud.querySelector('[data-nav=goal]');
      const d=town.doors.reduce((a,b)=>Math.hypot(x-a.x,z-a.z)<=Math.hypot(x-b.x,z-b.z)?a:b);
      row.hidden=false;
      fieldText(row.children[0],bearing(d.x-x,d.z-z));
      fieldText(row.children[1],friendly?d.name:'Hostile city');
      fieldText(row.children[2],rangeText(Math.hypot(x-d.x,z-d.z)));
    }
  }else if(hud.dataset.city){
    delete hud.dataset.city;
    hud.querySelector('[data-nav=inn]').hidden=false;
    const p=at(c.trip.at);
    fieldText(title,G.t(p.n));
    fieldText(hud.querySelector('header small'),zone(p.z)+(G.risky(c,p.z)?' · Contested':''));
    hud.querySelector('.fieldKey').style.display='';
  }
  const cave=G.hollows?.level(c.trip.at,pos.x),action=G.hollows?.action(c,pos);
  if(cave||hud.dataset.cave){
    fieldText(title,cave?cave.name:G.t(at(c.trip.at).n));
    hud.querySelector('.fieldKey').style.display=cave?'none':'';
    hud.querySelector('[data-v=leave]').hidden=!!cave;
    if(cave){
      hud.dataset.cave='1';
      for(const row of hud.querySelectorAll('[data-nav]'))row.hidden=true;
      for(const marker of hud.querySelectorAll('[data-point]'))marker.style.display='none';
    }else delete hud.dataset.cave;
  }
  if(action){
    near='passage';
    const b=hud.querySelector('[data-site=passage]');
    b.dataset.target='passage:'+action.label;
    fieldText(b.firstElementChild,action.label);
  }
  if (c.trip.cue || c.trip.hunted) near='';
  teachMovement(hud,pos,!near&&!sight.battle&&!pos.run);
  if (hud.dataset.near===near) return;
  hud.dataset.near=near;
  hud.querySelector('.fieldStatus').hidden=!!near;
  for (const b of hud.querySelectorAll('[data-site]')) {
    b.hidden=b.dataset.site!==near;
    b.toggleAttribute('data-field-use',!b.hidden);
  }
};
// Automatic walking keeps quest and return controls on the ordinary Road.
// The destination and clock belong to the same leg as the progress bar.
const walkHUD = c => {
  const t=c.trip, via=t.go!=null && t.go!==t.to;
  return `<div id="roadPad" aria-hidden="true"></div>
    <div id="fieldHUD" class="autoRoad">
      <header>
        <small>${t.approach?.stop?'Joining road':t.home1?'Walking home':'Auto travel'} · <span id="walkZone"></span></small>
        <div class="fieldNav"><div data-nav="goal"><b></b><span></span><b></b></div></div>
        <div class="roadTime"><div class="bar way"><i id="way"></i></div><b id="wayt"></b></div>
        ${via?'<div class="roadFinal">Destination · '+pn(at(t.go))+'</div>':''}
        <button type="button" data-a="sheet" data-v="menu" aria-label="Character menu" class="walkHero">
          ${U.nm(c.name)}<span class="fieldLife"><i id="mehp"></i><b id="currentHP"></b></span>
        </button>
      </header>
      ${roamMini([])}
    </div>`;
};
U.updateWalk = (c,pose) => {
  const hud=document.querySelector('#fieldHUD.autoRoad');
  if (!pose || !hud || c.trip?.phase!=='walk') return;
  const z=pose.zone || at(c.trip.at).z;
  fieldText(hud.querySelector('#walkZone'),zone(z)+(G.risky(c,z)?' · Contested':''));
  hud.querySelector('#fieldHero').setAttribute('transform',`translate(56 56) rotate(${-pose.yaw*180/Math.PI})`);
  fieldChart(c,pose,hud,fieldSight(c,pose));
};

// Populate a freshly mounted instrument immediately, even when rendering is
// stepped for screenshots or paused between server snapshots.
U.after.now = c => {
  if (c.trip?.phase!=='walk') return;
  const canvas=document.querySelector('.autoRoad .roamMini canvas');
  if (canvas && (!canvas.chart || G.stage?.manual)) U.updateWalk(c,X.walkPose(c));
};
const fieldGone = () => U.head('The trail has changed')+U.btn('close','','Continue');
U.sheets.waypost = c => {
  if (!c.trip?.roam) return fieldGone();
  const p=at(c.trip.at);
  const rows=G.explore.exits(c).map(({place:q,dir,arrow,distance})=>{
    const r=X.route(c,p.i,q.i,true);
    if (!r) return '';
    const risk=r.legs.some(l=>G.risky(c,at(l.to).z)) || G.risky(c,p.z);
    return `<button type="button" class="row" data-a="roam" data-v="travel:${q.i}">
      <span class="wayBearing"><span aria-hidden="true">${e(arrow)}</span>${e(dir)}</span>
      <span class="m"><b>${pn(q)}</b>
        <small>${e(zone(q.z))} · ${G.isInn(q)?'Inn · Bank haul':'Levels '+q.lo+'–'+q.hi}</small>
        ${risk?'<small class="bad">Contested ground</small>':''}
      </span><b class="gold">${U.dur(X.travelTime(c,r))} ›<small>${n(Math.round(distance))} yd</small></b></button>`;
  }).join('');
  return U.head('Choose a road',pn(p))+
    (rows ? '<p class="lead">Walk automatically to a clearing or an inn. Creatures can attack along the way.</p><div class="list">'+rows+'</div>' : '<p>No nearby routes are open.</p>')+
    U.btn('close','','Keep exploring','alt');
};
U.sheets.scout = c => {
  if (!c.trip?.roam?.scouted) return fieldGone();
  const p=at(c.trip.at), home=X.nearestInn(c,p.i);
  const resources=['Mining','Herbalism','Fishing'].map(k=>X.nodeAt(c,p,k)).filter(Boolean);
  const hunt=X.contract(c), {m:pack,battle,returns}=X.visiblePack(c), senses=X.senses(c,pack);
  const status=battle ? U.nm(battle.hero.name)+' is fighting '+e(G.t(battle.mob.n))+'.'
    : returns ? respawn(c,returns) : 'No quarry in sight.';
  return U.head('Scouting report',pn(p)+' · '+(G.risky(c,p.z)?'Contested':'Home territory'))+
    (c.trip.discovery?'<p class="note">'+e(c.trip.discovery)+'</p>':'')+
    '<h3>On the trail</h3>'+(pack.length?'<div class="list">'+pack.map((m,i)=>`<div class="row"><span class="m"><b class="${U.con(c,m.lvl)}">${e(G.t(m.n))}</b>
      <small>${e(m.type)} · Level ${m.lvl}${m.trait?' · Leader':m.elite?' · Elite':''}</small></span></div>`).join('')+'</div>':'<p>'+status+'</p>')+
    (hunt?`<p>${e(hunt.q.n)} · ${hunt.progress} / ${hunt.q.s.need} tracks to ${e(hunt.q.s.leader)}</p>`:'')+
    (resources.length?'<h3>Within your skill</h3><p>'+resources.map(r=>e(G.t(r.n))).join(' · ')+'</p>':'')+
    (home?`<h3>Nearest inn</h3><p>${pn(at(home.i))} · ${U.dur(home.sec)} on foot</p>`:'')+
    U.btn('close','','Keep exploring','alt');
};

const out = c => {
  const t = c.trip, P = at(t.at), h = X.haul(c), m = X.mult(c), risky = G.risky(c, P.z), home = X.nearestInn(c, t.at), inst = c.act?.t === 'inst', walk = t.phase === 'walk', hunt = X.contract(c);
  if(t.phase==='work'&&!X.busy(c)&&U.field(c)){
    if(t.roam)return U.exploreHUD(c);
    // A result can precede the walking command by one simulation tick.
    // Keep the field open during that gap without offering stale actions.
    if(t.enterField&&t.fieldPos?.recovering&&!t.pick&&!t.cue&&c.ph?.k!=='ghost')
      return '<div id="fieldPad" data-returning inert aria-hidden="true"></div>';
  }
  const party = t.party;
  const partyControls = party && ('<button class="roadBag" data-a="sheet" data-v="haul">'+partyBag(party)+' ›</button>' +
    '<div class="roadActions">' + ((walk||party.chapter==='company')&&!t.home1 ? U.btn('bank','walk',party.recall?'Returning after combat':walk?'Turn back':'Return home','alt',!!party.recall) : '') + '</div>' +
    '<div class="travelLinks"><button data-a="settings">Settings</button></div>');
  const combat = !walk && t.phase!=='camp' && c.ph?.k!=='gather' && c.ph?.k!=='scout', q = !hunt && combat && !inst && c.duty.goal==='quests' && G.nextQuest(c,G.ZONE[P.z]);
  if(U.field(c)) {
    const s=G.cur(c), enemy=c.ph?.k==='fight'&&!c.F?.over&&c.F?.m;
    const xp=c.lvl<60?Math.floor(100*c.xp/G.XP[c.lvl]):100;
    const auto=walk && X.watchRoad(c);
    const instruments=auto ? walkHUD(c) : `<div class="unitPair">
      <button class="unit player" data-a="sheet" data-v="menu" aria-label="Character menu">
        <span class="cameo" style="--progress:${xp}%"><canvas id="unitFace" width="144" height="144"></canvas><b>${c.lvl}</b></span>
        <span class="unitName">${U.nm(c.name)}<em id="classState">${xp}%</em></span>
        <span class="bar"><i id="mehp"></i><b id="currentHP"></b></span>
        <span class="bar thin ${s.res}"><i id="meres"></i></span><small id="ability"></small>
      </button>
      <div class="unit target ${enemy?'engaged':''}">
        <span class="unitName">${enemy?e(enemy.n):walk?'Travelling':c.ph?.k==='rest'?'Resting':c.ph?.k==='turnin'?'Reward collected':t.ahead && X.mastery(c)?.on === false ? 'Ready to fight' : combat?'On the trail':doing(c)}${enemy?'<em>'+enemy.lvl+'</em>':''}</span>
        <span class="bar ${enemy?'foe':'way'}"><i id="${enemy?'foehp':walk?'way':'nextMob'}"></i><b id="${walk?'wayt':'enemyHP'}"></b></span>
        ${walk?'<small>To '+pn(at(t.to))+'</small>':''}
      </div>
    </div>
    <header class="location"><small>${zone(P.z)}${risky?' · '+U.deep(X.depth(c,P)):''}</small><h2>${pn(P)}</h2>${mood(c,P)}</header>
    ${U.compass(P)}`;
    return `${instruments}
    ${!party && !t.hunted && !t.cue && !t.pick && t.phase==='work' && t.ahead?.m.length===1 && !X.busy(c) && X.mastery(c)?.on===false && G.stage?.on
      ? `<button type="button" id="roadMark" hidden data-a="engage" aria-label="Engage ${e(t.ahead.m[0].n)}"><span>${!c.st.kills ? 'Tap to attack' : e(t.ahead.m[0].n)}</span></button>` : ''}
    <div class="missions${party?'':' roadDeck'}" data-drawer="${drawer}">
      ${party ? partyAhead(c) : `${detourNote(t.detour)}${localTrail(c)}
      ${t.hunted?.prey && t.phase !== 'fight' ? hunted(c) : ''}
      ${auto?roadTools(c):ahead(c,roadTools(c))}
      ${t.find?`<div class="found"><b>${e(t.find.n)}</b> · Stay ${U.dur(t.find.end-c.t)}<div class="bar"><i id="fbar"></i></div></div>`:t.prize?`<p>Walk home with ${e(t.prize.n)}. You can be tracked.</p>`:''}
      <div id="roadQuests">
      ${hunt?bounty(c,hunt):q&&!q.s.leader?patrol(c,G.ZONE[P.z],q):''}
      ${c.st.kills<3?`<span class="bootTrack">Innkeeper’s boots <b>${c.st.kills} / 3</b></span>`:''}
      ${U.trail(c)}</div>`}
    </div>
    <div class="traveller" id="roadTravel">
      ${party ? partyControls : `<button class="roadBag" data-a="sheet" data-v="haul">${U.money(h.worth)}<span>· ${G.used(c)}/${G.slots(c)} slots</span><span class="gold">${t.sup>0?times(m):'No supplies'} ›</span></button>
      <div class="roadActions">${t.home1?U.btn('stand','','Stay','alt'):U.btn('bank','walk','Walk home','alt')}${U.btn('bank','hearth',c.hearth>c.t?U.dur(c.hearth-c.t):'n_5821','alt',c.hearth>c.t||!!t.prize)}${walk?'':U.btn('camp','',t.stay?'Resume':'Rest here','alt')}</div>
      <div class="travelLinks"><button data-a="sheet" data-v="orders">Orders</button><button data-a="settings" aria-haspopup="dialog">Settings</button><button data-a="sheet" data-v="life">${c.life?.on?'One life':'Life spent'}</button></div>`}
    </div>`;
  }
  if (party) return '<h2>'+pn(P)+'</h2>'+partyAhead(c)+(walk ? way('way','To '+pn(at(t.to))) : '')+partyControls;
  return `<header class="roadHead"><div><small>${zone(P.z)}${risky ? ' · '+U.deep(X.depth(c,P)) : ''}</small><h2>${inst ? e(c.act.n) : pn(P)}</h2></div><button data-a="sheet" data-v="orders">Orders ›</button></header>
  ${t.hunted?.prey && t.phase !== 'fight' ? hunted(c) : ''}
  ${ahead(c)}
  ${detourNote(t.detour)}${localTrail(c)}
  ${walk ? way('way', `To ${pn(at(t.to))}`) : combat || inst ? duel(c) : `<p>${doing(c)}</p>`}
  ${hunt ? bounty(c,hunt) : q && !q.s.leader ? patrol(c,G.ZONE[P.z],q) : inst ? '<p>'+doing(c)+'</p>' : ''}
  ${c.lvl<=2 && c.st.kills<3 ? `<div class="bootTrack">Innkeeper’s boots <b>${c.st.kills} / 3 kills</b></div>` : ''}
  ${t.find ? `<div class="found"><p>You found <b>${e(t.find.n)}</b>. Stay for ${U.dur(t.find.end - c.t)} to claim it.</p><div class="bar way thin"><i id="fbar"></i></div></div>` : t.prize ? `<div class="found"><p>Carry <b>${e(t.prize.n)}</b> home on foot. People have noticed.</p></div>` : ''}
  <button class="roadBag" data-a="sheet" data-v="haul"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${I.bag}"/></svg>
    <span>Bag ${G.used(c)}/${G.slots(c)}</span>${h.worth?U.money(h.worth):''}<span class="dim">${t.sup>0?U.dur(c.t-t.since)+' out':'<b class="bad">No supplies</b>'}</span><b class="gold">${m>1.005 || m<.995 ? times(m) : 'Haul'} ›</b></button>
  <div class="roadActions">${inst ? U.btn('leave', '', 'Leave group', 'alt') : t.home1 ? U.btn('stand', '', 'Stay longer', 'alt') : U.btn('bank', 'walk', `Walk home${home && home.sec > 1 ? `<small>${U.dur(home.sec)}</small>` : ''}`, 'alt')}${inst ? '' : U.btn('bank', 'hearth', `n_5821<small>${c.hearth > c.t ? U.dur(c.hearth - c.t) : 'Bank now'}</small>`, 'alt', c.hearth > c.t || !!t.prize)}${inst || walk ? '' : U.btn('camp', '', t.stay ? 'Resume' : 'Rest here', 'alt')}</div>
  ${U.trail(c)}`;
};
const report = c => { const L = c.last; if (!L) return ''; if(L.company)return U.btn('sheet','report','Patrol · '+e(L.company.reason)+'<small>'+L.kills+' kills · '+U.money(L.worth)+' banked</small>','alt'); if (L.party) return U.btn('sheet','report','Last party trip · '+pn(at(L.party.stop))+' ›','alt'); return `<button type="button" class="haul" data-a="sheet" data-v="report"><span>${L.how === 'death' ? `Killed by ${e(L.by)}. Lost` : 'Your last trip brought home'}</span><span style="text-align:right">${U.dur(c.t - L.t)} ago</span><b class="v ${L.how === 'death' ? 'bad' : ''}">${U.money(L.worth)}</b><b class="mul" aria-hidden="true">›</b></button>`; };
const graveNotice = (c,hurt) => {
  if (!X.activeGrave(c)) return '';
  const g=c.grave, level=X.recoveryLevel(g);
  const wait=X.mastery(c,at(g.at).z)?.on===false ? 'Patrol is off here. Choose when to return.' :
    level>60 ? 'Automatic recovery paused. You can still challenge the guardian.' :
    level>c.lvl ? 'Automatic recovery waits until level '+level+'.' : '';
  return `<div class="hunt"><p><b>Level ${g.lvl} · ${e(G.t(g.by))}</b> guards your belongings at ${pn(at(g.at))} for another ${U.dur(g.until-c.t)}. ${wait}</p>
    ${hurt ? '' : `<div class="btns">${U.btn('sheet', 'out:'+g.at, 'Go and get it')}</div>`}</div>`;
};
const inn = c => {
  const P = at(c.at), wait = X.departAt(c) - c.t, going = c.act && c.act.t === 'road', hurt = c.grief > c.t, jobs = G.acct.chars.filter(x => x.job && x.job.n > x.job.done), ready = jobs.reduce((a, w) => a + (!w.job.autoSettle&&X.parked(w) ? Math.min(w.job.n, Math.floor((c.t - w.job.t0) / w.job.T)) - w.job.done : 0), 0), bg = c.act && c.act.t === 'bg';
  return `<div class="at"><div><h2>${pn(P)}</h2><small>${hurt ? `A healer is patching you up. ${Math.ceil(c.grief - c.t)} seconds.` : bg ? 'Fighting in a battleground' : `${zone(P.z)}. Safe here${c.lvl < 60 && c.rest > G.XP[c.lvl] * .01 ? `, ${Math.round(c.rest / G.XP[c.lvl] * 100)}% rested` : ''}.`}</small></div></div>
  ${going && c.job ? '<p class="lead">You’ll finish your workshop order before heading out.</p>' : ''}
  ${c.spoils ? `<div class="found"><p>You beat <b>${U.nm(c.spoils.n || 'them')}</b>. Take one thing they wore.</p>${U.btn('sheet', 'spoils', 'Choose')}</div>` : ''}
  ${graveNotice(c,hurt || bg)}
  ${ready > 0 ? `<div class="found"><p>${ready} finished piece${ready > 1 ? 's' : ''} from the workshop.</p>${U.btn('jobget', '', 'Collect')}</div>` : ''}
  ${bg ? U.btn('stop', '', 'Leave the battleground', 'alt') : going ? `<div class="btns fill">${U.btn('stay', '', `Stay here<small>${wait > 0 ? `leaving in ${Math.ceil(wait)}s` : 'about to leave'}</small>`, 'alt')}${U.btn('sheet', 'out', 'Change the plan', 'alt')}</div>` : U.btn('sheet', 'out', 'Set out', 'cta', hurt)}
  ${G.stage?.on && !c.act && !hurt && !c.spoils ? U.btn('roam','depart',X.wharf(c.at)?.id===c.at?'Walk to the ferry · Explore on foot':P.k==='city'?'Walk the streets · '+G.t(P.n):'Explore on foot','alt') : ''}
  ${!c.act&&!hurt&&!c.spoils&&X.localTrail(c).length?U.btn('sheet','starter','Hunting grounds · Levels 1–10','alt'):''}
  ${!c.act&&c.fireLesson&&!(c.campcd>c.t)?U.btn('sheet','firstFire','Light your first campfire','alt'):''}
  ${!c.act&&!hurt&&!c.spoils?storyButton(c):''}
  ${!c.act&&!hurt&&!c.spoils?companyButton(c):''}
  ${X.customer(c)?U.btn('companyWorkshop','','Infirmary work order<small>Six bandages · '+U.money(96)+'</small>','alt'):''}
  ${!going && !bg && !hurt && !c.spoils ? U.btn('partyPlan','','Travel with Eda<small>Warrior & priest · Practice trip</small>', 'alt') : ''}
  ${report(c)}${U.trail(c)}
  <div class="tiles">${tile('sheet', 'fly', I.fly, 'Travel', 'Flights, boats & zeppelins')}${tile('goto', 'chr:jobs', I.forge, 'Workshop', jobs.length ? `${jobs.length} job${jobs.length > 1 ? 's' : ''} running` : 'Make things here')}${tile('sheet', 'garr', I.flag, 'Garrison', 'Give gear for Honor')}${G.acct.chars.length > 1 ? tile('sheet', 'post2', I.post, 'Post', 'To your own characters') : tile('goto', 'chr:bags', I.bag, 'Your chest', `${G.used(c)} of ${G.slots(c)} slots`)}</div>`;
};
U.views.now = c => c.fly ? aboard(c) : c.trip ? out(c) : inn(c);

// ---------- setting out ----------
const nodePlace = U.nodePlace = (c, k, nd) => { let b = null; for (const p of G.PLACE) if (p.k === 'wild' && X.nodeAt(c, p, k) === nd && p.lv <= c.lvl + 3) { const r = X.route(c, c.trip ? c.trip.at : c.at, p.i, !!c.trip); if (r && (!b || r.sec < b[0])) b = [r.sec, p]; } return b && b[1]; };
const plan = c => { const o = U.f.o || (U.f.o = {...c.duty}); return o; };
const target = (c, o) => { if (o.place != null) return at(o.place); if (o.goal === 'quests') { const d = c.duty; c.duty = {...d, ...o}; const p = X.aim(c); c.duty = d; return p; } const nd = o.goal !== 'hunt' && G.NODES.filter(x => x.p === o.goal && x.s <= c.prof[o.goal].s).pop(); return nd ? nodePlace(c, o.goal, nd) : (c.grave && at(c.grave.at)) || X.questPlace(c, G.bestZone(c).n)?.p || null; };
const under = (c, o, f) => { const d = c.duty; c.duty = {...d, ...o}; try { return f(); } finally { c.duty = d; } };
const ordersOf = (c, o, a) => `${X.isGather(o.goal) ? `<p class="lead">Your hero chooses nearby deposits and skips busy ones. Creatures can attack on the way. Your combat orders apply while you’re away.${o.foe==='avoid' && o.again ? ' If another player kills you there, you’ll try a nearby source of the same resource for one trip when possible.' : ''}</p>` : ''}<details class="planDetails" ${a==='ord'||U.open.planOrders?'open':''}><summary ${a==='pl'?'data-o="planOrders"':''}>Orders · ${o.hours}h · ${PACE[o.pace][0]}</summary><h3>Enemy players</h3>${chips(a, 'foe:' + o.foe, Object.entries(FOE).map(([k, v]) => ['foe:' + k, v[0]]), 0)}<p class="lead">${FOE[o.foe][1]}</p>
  <h3>In a fight</h3>${chips(a, 'pace:' + o.pace, Object.entries(PACE).map(([k, v]) => ['pace:' + k, v[0]]))}<p class="lead">${PACE[o.pace][1]}</p>
  <h3>Be home within</h3>${chips(a, 'hours:' + o.hours, [1, 2, 4, 8, 12].map(h => ['hours:' + h, `${h}h`]))}
  </details><label class="tog"><input type="checkbox" data-c="${a}again" ${o.again ? 'checked' : ''}>Repeat after banking</label>`;
const goals = c => Object.entries(GOAL).filter(([k]) => k === 'quests' || k === 'hunt' || c.prof[k]);
const info = (c, p, o) => { const r = X.route(c, c.trip ? c.trip.at : c.at, p.i, !!c.trip), th = under(c, o, () => X.threat(c, p)), pay = X.pay(c, p); return {r, th, pay}; };
const facts = (c, p, o) => { const {r, th, pay} = info(c, p, o); return `<div class="stats"><div><span>Getting there</span><b>${X.firstRide(c,p) ? 'First ride · 5s' : r ? r.sec < 30 ? 'You are here' : U.dur(r.sec) : 'No way'}</b></div><div><span>Creatures</span><b class="${U.con(c, p.lv || c.lvl)}">${p.lo ? `${p.lo} to ${p.hi}` : 'none'}</b></div><div><span>Pays</span><b class="gold">${times(pay)}</b></div><div><span>Enemy players</span><b class="${th > .3 ? 'bad' : ''}">${G.online?.account ? (G.risky(c,p.z) ? 'Nearby rivals only' : 'Safe') : th ? th > .5 ? `about ${th.toFixed(1)} an hour` : `1 in ${Math.round(1 / th)} hours` : 'none'}</b></div></div>`; };
U.sheets.out = (c, v) => {
  if (v === 'party') return partyPlan(c);
  const o = plan(c); if (v && U.f.outv !== v) { U.f.outv = v; o.place = +v; if (o.goal === 'quests') { const q = X.aim(c); if (!q || q.i !== +v) o.goal = 'hunt'; } }
  const p = target(c, o), P = U.f.pk || (U.f.pk = Object.fromEntries(Object.entries(c.packed || {[c.set.food]:4, [c.set.elixir]:4, [c.set.potion]:5}).filter(([id]) => id && c.bag[id]).map(([id, k]) => [id, Math.min(k, c.bag[id])]))), can = Object.keys(c.bag).filter(id => X.packable(c, id)), one = c.life && c.life.on;
  const q = p && o.goal==='quests' && G.nextQuest(c,G.ZONE[p.z]);
  return U.head('Set out', `From ${pn(at(c.at))}`) + chips('pl', 'goal:' + o.goal, goals(c).map(([k, x]) => ['goal:' + k, x[0]]), 0) + `
  ${p ? `<div class="note"><div class="at"><div><h3 style="margin:0">${pn(p)}</h3><small>${zone(p.z)}, ${G.risky(c, p.z) ? U.deep(X.depth(c, p)) : 'your own land'}</small></div>${U.btn('pickmap', '', 'Map', 'alt')}</div>${q?.s?.leader ? `<p class="gold">${e(q.n)} · Defeat ${e(q.s.leader)}</p>` : ''}</div>${p && (G.risky(c,p.z)||o.goal!=='quests') ? facts(c,p,o) : ''}` : `<p class="note">Choose where to go on the map.</p>${U.btn('pickmap', '', 'Open the map', 'alt')}`}
  ${c.lvl===1 && c.st.kills<3 ? '<p class="lead">Uncommon boots guaranteed on kill three.</p>' : ''}
  ${p && G.risky(c, p.z) ? `<p class="lead">${one ? '<b class="gold">Your one life counts out there.</b> Lose it and you drop everything you carry and wear.' : 'If someone kills you there, they take your haul and one thing you wear.'}</p>` : ''}
  ${can.length? `<details class="planDetails" ${U.open.packPlan?'open':''}><summary data-o="packPlan">Pack · ${Object.values(P).reduce((n,v)=>n+v,0)} supplies</summary>` : ''}${can.length ? `<div class="list">${can.map(id => `<div class="row">${U.ico(id)}<div class="m">${U.link(id)}<small>${c.bag[id]} in your chest</small></div><div class="step"><button type="button" class="arr" data-a="pk" data-v="-1:${e(id)}" aria-label="Pack fewer ${e(id)}" ${P[id] ? '' : 'disabled'}>−</button><b>${P[id] || 0}</b><button type="button" class="arr" data-a="pk" data-v="1:${e(id)}" aria-label="Pack more ${e(id)}" ${(P[id] || 0) < c.bag[id] ? '' : 'disabled'}>+</button></div></div>`).join('')}</div></details>` : '<p class="lead">No food or potions to pack.</p>'}
  ${!c.act && !c.spoils ? U.btn('partyPlan','','Practice with Eda','alt') : ''}
  ${U.huntOrders(c,o,p,false)}${ordersOf(c, o, 'pl')}${U.btn('setout', '', 'Set out', 'cta', !p)}`;
};
U.sheets.orders = c => U.head('Orders', 'What you do while nobody is watching') + storyButton(c) + (c.trip ? `<h3>What to do</h3>${chips('ord', 'goal:' + c.duty.goal, goals(c).map(([k, x]) => ['goal:' + k, x[0]]), 0)}` : '') + U.huntOrders(c,c.duty,c.trip && at(c.trip.at),true) + ordersOf(c, c.duty, 'ord') + U.btn('close', '', 'Done');
const cast = v => { const i = v.indexOf(':'), k = v.slice(0, i), x = v.slice(i + 1); return {[k]:k === 'hours' ? +x : x}; };
Object.assign(U.acts, {
  partyPlan:() => { U.f.partyMode = 'switch'; U.show('out','party'); },
  partyRole:v => { U.f.partyMode = v; },
  partyStart:async v => {
    await U.order('start',{party:v});
    U.f = {}; U.close(); U.tab = 'adv'; U.sub.adv = 'now';
  },
  firstHunt:async () => {
    if(G.stage?.on && X.firstRide(U.c,X.aim(U.c)))await U.order('roam',{op:'first'});
    else await U.order('start',{});
    U.f = {}; U.close(); U.tab='adv'; U.sub.adv='now';
  },
  pl:(v, c) => { Object.assign(plan(c), cast(v)); if (v.startsWith('goal:')) { plan(c).place = null; plan(c).quarry = null; } }, plagain:(v, c) => { plan(c).again = v ? 1 : 0; }, ord:v => U.order('order', {orders:cast(v)}), ordagain:v => U.order('order', {orders:{again:v ? 1 : 0}}).catch(x => U.toast(x.message)),
  pk:(v, c) => { const i = v.indexOf(':'), id = v.slice(i + 1), P = U.f.pk || (U.f.pk = {}); P[id] = Math.max(0, Math.min(c.bag[id] || 0, (P[id] || 0) + +v.slice(0, i))); }, pickmap:() => { U.close(); U.tab = 'map'; U.sub.map = 'map'; },
  setout:async (v, c) => { const o = plan(c), p = target(c, o), pack = Object.fromEntries(Object.entries(U.f.pk || {}).filter(([id, k]) => k > 0 && c.bag[id] >= k)), {goal, foe, pace, hours, again} = o, keep = goal === 'quests' ? null : p.i; if (c.act && c.act.t === 'road') await U.order('order', {orders:{again:0}}); await U.order('start', {...(goal === 'quests' && o.place == null ? {} : {to:p.i}), pack, orders:{goal, foe, pace, hours, again, place:keep, returnOn:o.returnOn || '', quarry:goal === 'hunt' && X.prey(c,p).some(m=>m[0]===o.quarry) ? o.quarry : null}}); U.f = {}; U.close(); U.tab = 'adv'; U.sub.adv = 'now'; },
  patrol:(zone,c) => U.order('order',{orders:{zone,patrol:X.mastery(c)?.on ? 0 : 1}}),
  engage:(_,c) => {
    if (!c.trip?.ahead || c.trip.pick || U.fighting || c.trip.cue || c.trip.hunted) return;
    return U.order('pull');
  },
  pull:chapter => U.order('pull',chapter ? {chapter} : {}), more:() => U.order('more'), skip:() => U.order('skip'), flee:() => U.order('flee'), face:sd => U.order('face', {side:sd == null || sd === '' ? undefined : +sd}), bank:how => U.order('bank', {how}), camp:() => U.order('camp'), stand:(v, c) => U.order('go', {place:c.duty.place != null && c.duty.goal !== 'quests' ? c.duty.place : c.trip.at}), leave:(v, c) => U.order('go', {place:c.trip.at}), stay:() => U.order('order', {orders:{again:0}}), jobget:() => U.order('collect'),
  choose:id => U.order('choose', {item:id}).then(() => U.close()), gohere:v => U.order('go', {place:+v}).then(() => { U.close(); U.tab = 'adv'; U.sub.adv = 'now'; }), flyto:v => U.order('fly', {to:+v}).then(() => { U.close(); U.tab = 'adv'; U.sub.adv = 'now'; U.stage(); }),
  stop:(v, c) => { G.setAct(c, null); U.save(); },
});

// ---------- what you carry, the report, your one life ----------
const loot = items => { const l = Object.keys(items).filter(id => G.item(id)).sort((a, b) => G.item(b).q - G.item(a).q || G.item(b).v * items[b] - G.item(a).v * items[a]); return l.length ? `<div class="bags">${l.slice(0, 48).map(id => U.ico(id, items[id])).join('')}</div>` : ''; };
U.sheets.haul = c => {
  const p = c.trip?.party;
  if(p?.chapter==='company'){
    const h=X.haul(c),w=companyPair(p);
    return U.head('Company haul',p.count+' / '+p.limit+' packs')+
      '<p>'+U.money(h.worth)+' · '+c.trip.kills+' kills · '+(c.trip.xp||0)+' XP</p>'+
      (w?'<p>'+e(w.name)+' · '+(p.shared||0)+' XP on return</p>':'')+loot(h.items)+U.btn('close','','Back to the road');
  }
  if (p) return U.head('Shared bag',partyTitle(p.mode)) + '<h3>'+partyBag(p)+'</h3>' +
    (p.staff ? '<p>Eda can replace her ash staff once you reach the inn. A defeat before then loses the staff.</p>' : '') +
    '<p class="lead">Practice gear stays with the borrowed party. Your own bags stay at the inn.</p>' + U.btn('close','','Back to the road');
 const t = c.trip, h = X.haul(c); if (!h) return U.head('Nothing yet') + '<p>You are at an inn. Everything you own is safe.</p>'; const P = at(t.at), L = [['How far out you are', X.pay(c, P)], ['Warmed up by staying out', 1 + X.warmth(c)], ['Your one life', 1 + X.lifePct(c) / 100], [`Pace: ${PACE[c.duty.pace][0].toLowerCase()}`, K.yield[c.duty.pace]], ...(t.sup > 0 ? [] : [['Out of supplies', K.dry]])];
  return U.head('What you are carrying', 'Yours once you reach an inn') + `<p class="lead">Supplies left for ${U.dur(t.sup)} · ${t.home1 ? 'Heading home' : 'Due home in '+U.dur(c.duty.hours*H-(c.t-t.since))}</p><div class="big"><div><b>${U.money(h.worth)}</b>in all</div><div><b>${U.money(h.gold)}</b>in coin</div><div><b>${n(t.kills)}</b>kills</div></div>${fieldMap(c)}${gatherSummary(t)}${U.finds(t)}${loot(h.items)}<h3>Why you earn ${times(X.mult(c))}</h3><div class="stats">${L.map(([a, b]) => `<div><span>${a}</span><b class="${b > 1 ? 'good' : b < 1 ? 'bad' : ''}">${times(b)}</b></div>`).join('')}</div><p class="lead">Coin, materials and the chance of finding gear all go up with it. Each hour out adds 5%, and banking starts that again.</p>`; };
U.sheets.report = c => { const L = c.last; if (!L) return U.head('No trips yet'); if (L.party) return partyReport(c,L,L.party); const died = L.how === 'death';
  return (died ? `<div class="fallen"><h2>${L.one ? 'Your one life is over' : 'You fell'}</h2><p>${L.foe ? U.nm(L.by) : e(L.by)}, ${pn(at(L.at))}</p><p class="quip">${G.quip('deaths', Math.floor(L.t))}</p></div>` : U.head(L.how === 'hearth' ? 'Home in a blink' : L.how === 'orders' ? 'Home, as ordered' : 'Safe at the inn', `${pn(at(L.at))}, after ${U.dur(L.sec)}`)) +
  `<div class="big"><div><b class="${died ? 'bad' : ''}">${U.money(L.worth)}</b>${died ? 'lost' : 'banked'}</div><div><b>${n(L.kills)}</b>kills</div>${L.xp ? `<div><b>${n(L.xp)}</b>XP</div>` : ''}${L.won ? `<div><b>${L.won}</b>player${L.won > 1 ? 's' : ''} beaten</div>` : ''}${L.life ? `<div><b>+${L.life}%</b>your one life pays now</div>` : ''}</div>
  ${[...(L.chapters||[]),L.discovery].filter(Boolean).map(line=>'<p class="note">'+e(line)+'</p>').join('')}
  ${L.chapters?.length||L.discovery?storyButton(c):''}
  ${L.company?companyReport(c,L.company):''}${detourNote(L.detour)}${gatherSummary(L)}
  ${died && L.worn && L.worn.length ? `<h3>Taken from your body</h3><div class="bags">${L.worn.map(id => U.ico(id)).join('')}</div>` : ''}${died && L.broke && L.broke.length ? `<h3>Broken for good</h3><div class="bags">${L.broke.map(id => U.ico(id)).join('')}</div>` : ''}
  ${died && L.one ? '<p>From here on you play on without the one life: no bonus, but a death costs you only the haul and one thing you wear. The innkeeper has lent you some old gear.</p>' : ''}${died && c.grave ? `<p class="note">${e(c.grave.by)} is standing on your things. They stay there for ${U.dur(c.grave.until - c.t)}.</p>` : ''}
  ${!c.trip && c.act?.t==='road' && c.duty.again ? U.btn('stay','','Stay at the inn<small>Leaving in '+U.dur(X.departAt(c)-c.t)+'</small>','alt') : ''}
  ${U.finds(L)}${Object.keys(L.items).length ? `<h3>${died ? 'Lost with the bag' : 'Brought home'}</h3>${loot(L.items)}` : ''}${c.spoils ? U.btn('sheet', 'spoils', 'Choose your prize') : ''}${U.btn('close', '', 'Carry on', c.spoils ? 'alt' : '')}`; };
U.sheets.life = c => { const L = c.life || {}, p = X.lifePct(c), nx = K.lifeEvery - (L.sec || 0) % K.lifeEvery; return U.head(L.on ? 'Your one life' : 'One life, spent') + (L.on ? `<div class="big"><div><b>+${p}%</b>to everything you bring home</div><div><b>${U.dur((L.sec || 0) + (c.trip ? c.trip.wild : 0))}</b>survived in the wild</div></div>${p < K.lifeMax ? U.bar(1 - nx / K.lifeEvery, `Next 1% in ${U.dur(nx)}`, `up to ${K.lifeMax}%`, 'linear-gradient(#f0a545,#9c5a14)') : ''}<p>Every four hours you survive on contested land adds 1%. ${L.began ? 'It has begun.' : 'It begins when you first leave your own starting lands.'}</p><p><b>If you die</b>, to a creature or a player, this flame goes out for good. You drop everything you carry and everything you wear, and a third of that gear breaks. Only a soulbound item stays with you.</p><p class="lead">After that you play on as normal. Later deaths cost your haul and one thing you wear.</p>` : L.end ? `<div class="big"><div><b>${U.dur(L.sec)}</b>survived</div><div><b>${L.end.lvl}</b>level reached</div></div><p>Ended by ${L.end.foe ? U.nm(L.end.by) : e(L.end.by)} at ${pn(at(L.end.at))}.</p><p>A death now costs your haul and one thing you wear. A new character starts with a new flame.</p>` : '<p>This character has none.</p>'); };

// ---------- the other side ----------
const wears = eq => `<div class="bags">${Object.values(eq).filter(id => G.item(id)).sort((a, b) => G.item(b).q - G.item(a).q || G.item(b).il - G.item(a).il).map(id => U.ico(id)).join('')}</div>`;
U.sheets.foe = c => { const h = c.trip && c.trip.hunted; if (!h) return U.head('They are gone') + U.btn('close', '', 'Good'); const f = h.foe, r = G.myRate(c), row = (t, a, b) => `<div><b>${t}</b>${U.bar(a / Math.max(a, b), 'You', n(a))}${U.bar(b / Math.max(a, b), 'Them', n(b), 'linear-gradient(#c9402f,#6d1810)')}</div>`; return U.head(U.nm(f.n), cls(f)) + `<p>${oddsLine(X.odds(c, f))}. Playing it yourself can turn that around.</p>${row('Damage a second', Math.max(r.dps, r.hps * .35), Math.max(f.rate.dps, (f.rate.hps || 0) * .35))}${row('Toughness', r.ehp, f.rate.ehp)}<h3>${f.one ? 'They wear, and you would take' : 'They wear, and you would pick one'}</h3>${wears(f.eq)}${f.gold || Object.keys(f.bag || {}).length ? `<p class="lead">They seem to be carrying a good haul too.</p>` : ''}<p>${f.one ? 'This is their one life. Win and you get everything that survives.' : 'Win and you take their haul and choose one of three pieces they wear.'}</p>${U.btn('close', '', 'Back')}`; };
U.sheets.spoils = c => { const s = c.spoils; return s ? U.head('Take one', `What ${U.nm(s.n || 'they')} wore`) + `<div class="list">${s.ids.map(id => { const it = G.item(id), u = G.upgrade(c, id), can = u && u.can && u.pct > 1; return `<div class="row">${U.ico(id, 0, can)}<div class="m">${U.link(id)}<small>${e(it.kind)}, item level ${it.il}${can ? `. <b class="good">${Math.round(u.pct)}% better than yours</b>` : ''}</small></div>${U.btn('choose', id, 'Take', can ? '' : 'alt')}</div>`; }).join('')}</div>` : U.head('Already chosen') + U.btn('close', '', 'Close'); };
const travelName={flight:'Raven flight',boat:'Boat',zeppelin:'Zeppelin'};
const itinerary=legs=>legs.map(l=>travelName[l.kind]+' to '+G.t(at(l.to).n)).join(' · ');
U.sheets.fly = c => {
  if(!X.parked(c))return U.head('Travel')+'<p>Reach an inn first.</p>';
  const list=G.PLACE.filter(p=>G.welcome(c,p)&&p.i!==c.at).map(p=>({p,path:X.timetable(c,p.i)}))
    .filter(o=>o.path).sort((a,b)=>a.path.sec-b.path.sec);
  const q=(U.f.flyq||'').trim().toLowerCase();
  const hit=list.filter(({p})=>!q||(G.t(p.n)+' '+G.t(p.z)).toLowerCase().includes(q));
  const local=hit.filter(o=>o.path.legs.length===1);
  const harness=c.lvl<60?'':X.hasParachute(c)?'Equipped · Jump from a raven to explore on foot.':
    c.bag[G.PARACHUTE]?'Equip in either trinket slot to jump from a raven.':
    c.st.skyfall?'Equip this trinket to jump from a raven.':'Defeat a raid boss at level 60 to earn this reusable parachute.';
  const row=({p,path})=>`<div class="row"><div class="m"><b>${pn(p)}</b><small>${zone(p.z)} · ${U.dur(path.sec)}</small>
    <small>${path.legs.length===1?travelName[path.legs[0].kind]:e(itinerary(path.legs))}</small>
    ${G.online&&path.legs.some(X.contestedLine)?'<small class="bad">Deck PvP · Packed supplies and worn gear at risk</small>':''}</div>
    ${U.btn('flyto',p.i,path.legs[0].vessel?'Book · '+Math.ceil(path.legs[0].t0-c.t)+'s':'Board','alt')}</div>`;
  return U.head('Flight paths & crossings','From '+G.t(at(c.at).n))+
    (harness?'<p class="lead">'+U.link(G.PARACHUTE)+' · '+harness+'</p>':'')+
    `<input type="search" id="flyq" placeholder="Search towns or zones" aria-label="Search towns" value="${e(U.f.flyq||'')}" data-c="noop">`+
    (!hit.length?'<p>No matching destination.</p>':'')+
    '<h3>Direct departures</h3><div class="list">'+local.map(row).join('')+'</div>'+
    '<h3>Connections</h3><p class="lead">One booking covers every transfer. You keep travelling if you leave.</p><div class="list">'+
    hit.filter(o=>o.path.legs.length>1).map(row).join('')+'</div>';
};
U.acts.deckView=(_,c)=>{
  const id=X.crossing(c)?.id;
  U.deckFocus=U.deckFocus===id?null:id;
};
U.jumpSite=c=>{
  const pose=X.flightPose(c);
  if(!pose)return '';
  const target=X.landing(pose);
  if(!target)return 'No clear landing nearby';
  const z=at(target.at).z,d=Math.hypot(target.dx,target.dz);
  const node=G.fieldDetails.nodes(c,pose,65,pose.at).find(n=>n.trained&&n.available&&!n.missing);
  const detail=d>15?'Glide '+Math.ceil(d)+' m':node?node.name+' · '+Math.round(node.distance)+' m':'';
  return zone(z)+' · '+(G.risky(c,z)?'PvP territory':'Home territory')+(detail?' · '+detail:'');
};
const aboard=c=>{
  const run=X.crossing(c),l=X.transit(c),waiting=l.vessel&&c.t<l.t0,later=c.fly.legs?.filter(q=>q.t0>=l.end)||[];
  const close=run&&U.deckFocus===run.id;
  const lens=G.stage?.on?'<small id="flightCamera">'+(run?'<span>WASD to walk · </span>':'')+
    (close?'Tap the deck to move':'Drag to rotate · Scroll or pinch to zoom<span> · Home to reset</span>')+'</small>':'';
  if(l.drop)return `<div class="at"><div><small>${G.PARACHUTE} · Parachuting</small>
    <h2>${zone(at(l.to).z)}</h2><small>Near ${pn(at(l.to))} · ${G.risky(c,at(l.to).z)?'PvP territory':'Home territory'}</small></div></div>`+
    way('way','Touchdown')+lens;
  const jump=l.kind==='flight'&&X.hasParachute(c);
  return `<div class="at"><div><small>${travelName[l.kind]} · ${pn(at(l.from))}</small><h2>${pn(at(l.to))}</h2>
  <small>${later.length>1&&innerWidth<900?later.length+' more legs to '+pn(at(c.fly.to)):later.length?'Then '+e(itinerary(later)):'Final stop · '+zone(at(l.to).z)}</small>
  ${l.vessel?`<p class="lead">${c.t<l.board?'At the dock · Boarding in '+U.dur(l.board-c.t):waiting?'Aboard · Departing in '+U.dur(l.t0-c.t):'Underway · Arriving in '+U.dur(l.end-c.t)}</p>`:''}
  ${G.online&&X.contestedLine(l)?'<small class="bad">Deck PvP while underway</small>':''}
  ${run&&!c.trip?.deck?U.btn('deckView','',close?'Overview':'Walk the deck','alt'):''}
  ${waiting&&c.fly.manual?U.btn('roam','disembark','Stay at '+pn(at(l.from)),'alt'):''}</div></div>`+
    way('way','Total time left')+
    (c.trip?.hunted?.prey&&c.trip.phase!=='fight'?hunted(c):'')+
    (jump?`<div class="btns fill">${U.btn('roam','jump','Parachute','cta')}</div>
      <small id="jumpSite"></small>
      <small>Jumping ends the flight. Normal ground dangers apply on landing.</small>`:'')+lens;
};


// ---------- garrison and post ----------
const spare = c => Object.keys(c.bag).filter(id => { const it = G.item(id); if (!it || !it.slot || G.loose(c, id) < 1) return false; const u = G.upgrade(c, id); return !u || !u.can || u.pct <= 1; });
U.sheets.garr = c => {
  const l = spare(c).sort((a,b) => G.item(b).v - G.item(a).v);
  const sum = l.reduce((a,id) => a + G.item(id).v * G.loose(c,id), 0);
  return U.head('The garrison', 'Quartermaster’s ledger') +
    `<p>Supplies donated so far · ${U.money(c.st.supplied || 0)} in vendor value</p>
    <p>Donations count toward this record only. You receive no gold or Honor, and the front stays where it is.</p>
    ${l.length ? `${U.btn('giveall', '', `Give all spare gear<small>Worth ${U.money(sum)}</small>`, 'cta')}
      <div class="list">${l.slice(0,40).map(id => `<div class="row">${U.ico(id,G.loose(c,id))}<div class="m">${U.link(id)}<small>Vendor value · ${U.money(G.item(id).v)} each</small></div>${U.btn('give',id,'Give','alt')}</div>`).join('')}</div>`
      : '<p class="note">You have no gear to spare. Upgrades and what you wear are never offered here.</p>'}`;
};
U.acts.give = (id, c) => U.order('deliver', {list:{[id]:G.loose(c, id)}}); U.acts.giveall = (v, c) => U.order('deliver', {list:Object.fromEntries(spare(c).map(id => [id, G.loose(c, id)]))}).then(() => { U.toast('The quartermaster salutes you'); U.close(); });
U.sheets.post2 = c => { const o = G.acct.chars.filter(x => x !== c), to = o.find(x => x.id === U.f.pto) || o[0], sel = U.f.psel || (U.f.psel = {}), ids = Object.keys(c.bag).filter(id => G.loose(c, id) > 0); if (!to) return U.head('Post') + '<p>You have no other characters yet.</p>'; return U.head('Post', 'Free, and it arrives at once') + chips('set', 'pto:' + to.id, o.map(x => ['pto:' + x.id, U.nm(x.name)]), 0) + (X.parked(to) ? '' : `<p class="note">${U.nm(to.name)} has to be at an inn to get post.</p>`) + `<label>Gold to send<input type="number" id="pgold" min="0" inputmode="decimal" value="${e(U.f.pgold || '')}" placeholder="0"></label><h3>Things to send</h3>${ids.length ? `<div class="chips">${ids.slice(0, 80).map(id => `<button type="button" data-a="psel" data-v="${e(id)}" aria-pressed="${!!sel[id]}"><span class="q${G.item(id).q}">${e(G.item(id).n)}</span>${G.loose(c, id) > 1 ? ` ×${G.loose(c, id)}` : ''}</button>`).join('')}</div>` : '<p class="lead">Your chest is empty.</p>'}${U.btn('mail2', to.id, `Send to ${U.nm(to.name)}`, 'cta', !X.parked(to) || !(Object.values(sel).some(Boolean) || +U.f.pgold > 0))}`; };
U.acts.psel = id => { U.f.psel[id] = !U.f.psel[id]; }; U.acts.mail2 = (to, c) => U.order('mail', {to, gold:Math.round((+U.f.pgold || 0) * 1e4), bag:Object.fromEntries(Object.keys(U.f.psel).filter(id => U.f.psel[id] && G.loose(c, id) > 0).map(id => [id, G.loose(c, id)]))}).then(() => { U.f.psel = {}; U.f.pgold = ''; U.toast('Sent'); U.close(); });
}
