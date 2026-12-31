// Professions, camp, trade camp, auction house and vendors.
{
const G = globalThis.WI, N = G.net, U = G.ui, e = U.e, n = U.n;
const COLN = {red:'d4', orange:'d3', yellow:'d2', green:'d1', gray:'d0'};
// The expedition's satchel is separate from the workshop chest. Use a read-only
// inventory view while travelling. All mutations still use the original hero.
const chest=c=>c.trip?.home?{...c,bag:c.trip.home.bag,gold:c.trip.home.gold}:c;
const duration=seconds=>{
  const t=Math.ceil(seconds);
  return t<60? t+'s' : Math.floor(t/60)+'m'+(t%60?' '+t%60+'s':'');
};
const cycle=(w,r)=>G.craftTime(w,r)*3;
const production=(c,w)=>{
  const j=w.job,r=G.RECIPES[j.r],on=G.road.parked(w)&&j.left==null;
  const clock=on?c.t:j.left??(c.trip?.party?.mate===w.id?c.trip.since:j.t0);
  const units=Math.min(j.n,Math.max(j.done,(clock-j.t0)/j.T));
  const order=G.road.contracts.find(o=>o.key===(j.infirmary?'clinic':j.customer));
  const payout=order?e(order.name)+' · '+U.money(order.pay):j.autoSettle?'Banks at home':'Collect at an inn';
  const status=!on?'Paused on the road':units>=j.n?'Ready':duration((j.n-units)*j.T)+' left';
  return `<div class="makerLine">${U.ico(r.n)}
    <div><b>${U.nm(w.name)} · ${e(r.n)}</b>
      ${U.bar(units/j.n,status,n(Math.floor(units)*r.q)+' / '+n(j.n*r.q))}
      <small>${payout} · ${duration(j.T)} per craft</small>
    </div></div>`;
};
const benches=c=>{
  const busy=G.acct.chars.filter(w=>w.job);
  const ready=G.road.parked(c)&&busy.some(w=>!w.job.autoSettle&&G.road.parked(w)&&
    c.t>=w.job.t0+w.job.T*(w.job.done+1));
  return `<section class="benches">
    <div class="benchHeader"><div><h3>${U.nm(c.name)}’s workshop</h3><small>${e(G.PLACE[c.at].n)} · ${busy.length?busy.length+' assigned':'Benches free'}</small></div>
    ${U.btn('benchCompany','','Company','alt',!G.road.parked(c))}</div>
    ${!G.road.parked(c)?'<p class="lead">Showing supplies at home. Return to an inn to give new orders.</p>':''}
    ${busy.map(w=>production(c,w)).join('')}
    ${ready?U.btn('jobget','','Collect finished work'):''}
    </section>`;
};
U.acts.benchCompany=()=>U.desktop.open('company');
const requests=c=>{
  const left=G.road.contracts.filter(o=>!c.done[o.key]&&!G.road.customer(c,o.key));
  if(!left.length)return '';
  const hunts=Math.max(0,...Object.keys(G.stories).map(z=>c.zones[z]||0));
  return `<section><h3>City noticeboard</h3><small>Complete local leader hunts in one starting zone to unlock each commission.</small>
    ${left.map(o=>`<div class="makerLine">${U.ico(G.RECIPES[o.id].n)}
      <div><b>${e(o.name)}</b><small>${o.quantity} × ${e(G.RECIPES[o.id].n)} · ${U.money(o.pay)}</small>
      <small>${hunts<o.hunts?hunts+' / '+o.hunts+' hunts':'Available in a city'}</small></div></div>`).join('')}
    </section>`;
};
const standing=(c,state)=>{
  const {r,w}=state,s=c.stock,home=chest(c);
  const job=w?.job;
  const pending=job?.by===c.id&&job.r===r.id&&!job.infirmary&&!job.customer?(job.n-job.done)*r.q:0;
  const stored=G.count(home,r.n);
  const batches=Math.ceil(Math.max(0,s.target-stored-pending)/r.q);
  const stock=G.road.stockStatus(home);
  const rows=r.re.map(x=>{
    const have=G.loose(home,x.n),keep=G.MATS[x.n]?.g==='meat'?1:0;
    const need=batches*x.c,gap=Math.max(0,need-Math.max(0,have-keep));
    return `<tr><td>${U.link(x.n)}</td><td>${n(have)}</td><td>${keep}</td><td>${need}</td><td class="${gap?'bad':'good'}">${gap||'—'}</td></tr>`;
  }).join('');
  return `<section class="standing"><h3>Standing order</h3>
    <div class="makerLine">${U.ico(r.n)}<div><b>${e(r.n)} · ${U.nm(w?.name||'Maker unavailable')}</b>
      ${U.bar(stored/s.target, 'Stored',n(stored)+' / '+s.target)}</div>
      ${U.btn('stock',c.id+':'+s.id+':0','Stop','alt',!G.road.parked(c)||c.act)}</div>
    <small>${e(stock.status)}${pending?' · '+pending+' committed':''}${w&&batches?' · '+duration(batches*cycle(w,r))+' work after current batches':''}</small>
    <table><thead><tr><th>To refill</th><th>Stored</th><th>Bait</th><th>Need</th><th>Short</th></tr></thead><tbody>${rows}</tbody></table>
    <small>Stored inputs only. Stopping lets the current batch finish.</small></section>`;
};
// A manual batch can buy vendor ingredients. The recipe's maximum alone
// doesn't account for several purchases competing for the same purse.
const bill=(c,r,qty)=>r.re.reduce((sum,x)=>sum+Math.max(0,qty*x.c-G.count(c,x.n))*(G.MATS[x.n]?.buy||0),0);
const capacity=(c,w,r)=>{
  let lo=0,hi=Math.min(200,G.road.makeable(c,w,r));
  while(lo<hi){
    const q=Math.ceil((lo+hi)/2);
    if(bill(c,r,q)<=c.gold)lo=q;
    else hi=q-1;
  }
  return lo;
};
const batchPlan=(c,w,r)=>{
  const home=chest(c),T=cycle(w,r),k=capacity(home,w,r);
  const unavailable=!G.road.parked(c)||!G.road.parked(w)||w!==c&&!G.hasAH(G.PLACE[w.at])||!!w.job;
  const rows=[...new Set([1,5,20,k])].filter(q=>q===1||q>0&&q<=k).map(q=>{
    const cost=bill(home,r,q);
    return `<tr><td>${n(q*r.q)}</td><td>${duration(q*T)}</td><td>${cost?U.money(cost):'—'}</td>
      <td>${U.btn('make',r.id+':'+q,'Make '+q,q===1?'':'alt',unavailable||q>k)}</td></tr>`;
  }).join('');
  const inputs=r.re.map(x=>{
    const have=G.count(home,x.n),price=G.MATS[x.n]?.buy;
    return `<tr><td>${U.link(x.n)}</td><td>${n(have)}</td><td>${x.c}</td>
      <td>${price?U.money(price):'<span class="'+(have<x.c?'bad':'good')+'">'+(have<x.c?'Missing':'Stored')+'</span>'}</td></tr>`;
  }).join('');
  const info=unavailable?w.job?'Maker busy. Check the workshop for completion time.':'Return to an inn with the maker available.':
    w===c?'Leaving the inn pauses your work.':U.nm(w.name)+' keeps working during your trip unless deployed.';
  return `<section class="batchPlan">
    <div class="benchHeader"><b>${U.nm(w.name)} · ${n(3600*r.q/T)} units/h</b><span>${n(G.count(home,r.n))} stored</span></div>
    <table><thead><tr><th>Input</th><th>Stored</th><th>Per craft</th><th>Shop / unit</th></tr></thead><tbody>${inputs}</tbody></table>
    <table><thead><tr><th>Output</th><th>Time</th><th>Shop bill</th><th>Crafts</th></tr></thead><tbody>${rows}</tbody></table>
    <small>${info} Manual batches use supplies first, including reserves, and buy missing shop inputs at the displayed cost.</small>
  </section>`;
};

const cityOrder=(c,contract)=>{
  const X=G.road,o=X.customer(c,contract.key);
  if(!o){
    if(c.done[contract.key]==='assigned')return '<p class="note">'+e(contract.name)+' · In progress · '+U.money(contract.pay)+' on completion at home.</p>';
    return '';
  }
  const workers=X.workers(G.acct).filter(w=>w.at===c.at&&w.done['made:'+o.r.n]&&w.prof[o.r.p]?.s>=o.r.sk);
  const inputs=o.inputs.map(x=>x.have+' / '+x.n+' '+e(G.t(x.id))+(x.held?' · keep '+x.held:'')).join('<br>');
  return '<div class="contract"><b>'+e(o.name)+'</b><p>“'+e(o.line)+'”</p><b>'+o.quantity+' × '+e(G.t(o.r.n))+' · '+U.money(o.pay)+'</b>'+
    '<p>Stored '+o.stock+' · keep '+o.keep+' · vendor value '+U.money(o.value)+'</p>'+
    U.btn('supplyCity',o.key,'Deliver from stock','alt',!o.canDeliver)+
    '<p>'+e(o.r.p)+' · ingredients '+U.money(o.cost)+' · margin '+U.money(o.pay-o.cost)+'<br>'+inputs+'</p>'+
    (workers.length?workers.map(w=>U.btn('cityBatch',o.key+':'+w.id,e(w.name)+(w.job?' · Busy':' · Make & deliver'+(U.desktop?.active?' · '+duration(o.quantity*cycle(w,o.r)):'')),'alt',!!w.job||!o.canMake)).join(''):
      '<small>Finish one '+e(G.t(o.r.n))+' with a maker in this city to assign the batch.</small>')+'</div>';
};
const supplyOrders=c=>{
  const s=c.stock,state=G.road.stockStatus(c),w=state?.w;
  const orders=G.road.contracts.map(o=>cityOrder(c,o)).join('');
  if(U.desktop?.active)return (state?standing(c,state):'')+
    (orders?'<section class="workOrders"><h3>City work orders</h3><small>One batch each. Margins use vendor values and shop prices for vials. Assigned makers use stored inputs only.</small><div>'+orders+'</div></section>':'');
  return (state?'<div class="note"><b>'+e(w?.name||'Unavailable maker')+' · '+e(G.t(state.r.n))+'</b><p>Keep '+s.target+' · '+G.count(c,state.r.n)+' in stock. '+e(state.status)+'</p><small>Uses stored materials at home. Keeps one of each raw meat for bait.</small>'+
    U.btn('stock',c.id+':'+s.id+':0','Stop replenishing','alt')+'</div>':'')+
    (orders?'<h3>City work orders</h3><p class="lead">Once per captain across all cities. Assigned batches use stored ingredients only. Margins use vendor values and the shop price for vials. Payment goes straight home.</p>'+orders:'');
};
U.views.jobs = c => {
  if(!U.desktop?.active)return skills(c);
  const selected=U.f.pr;
  return '<div class="workDesk">'+benches(c)+
    (selected?skills(c):'<div class="benchColumns"><section><h3>Professions</h3>'+skills(c)+'</section><section>'+supplyOrders(c)+others(c)+requests(c)+'</section></div>')+'</div>';
};
const skills = c => {
  const alt = G.acct.chars.find(x => x.id === U.f.pw && x !== c); if (alt && alt.prof[U.f.pr]) return job(c, U.f.pr, alt);
  const have = Object.keys(c.prof), main = have.filter(p => G.PROFS[p] !== 'second'), can = Object.keys(G.PROFS).filter(p => !c.prof[p]), p = c.prof[U.f.pr] ? U.f.pr : '';
  if (p) return job(c, p);
  const intro=U.desktop?.active?'':`<h2>Skills</h2>${U.f.company&&G.road.parked(c)?U.btn('sheet','company','Back to Company patrol','alt'):''}${supplyOrders(c)}<p class="lead">Two main professions, plus Cooking, First Aid and Fishing. Gathering ones also pay out while you fight.</p>${working(c)}`;
  return `${intro}<div class="list">${[...main, ...have.filter(p => G.PROFS[p] === 'second')].map(p => { const s = c.prof[p], t = G.nextTier(c, p); return `<button type="button" class="row" data-a="own" data-v="${p}"><span class="m"><b>${p}</b>${U.bar(s.s / s.cap, '', `${s.s} / ${s.cap}`)}${t && s.s >= s.cap - 10 ? `<small class="bad"><b>Train ${t.n} to go further</b></small>` : ''}</span><b aria-hidden="true">›</b></button>`; }).join('')}</div>
  ${main.length < 2 ? `<h3>Learn ${main.length ? 'your second' : 'a'} main profession</h3><div class="list">${can.map(p => `<div class="row"><div class="m"><b>${p}</b><small>${{Alchemy:'Potions, elixirs and flasks from herbs',Blacksmithing:'Mail, plate and weapons from bars',Enchanting:'Breaks down gear, enchants it',Engineering:'Guns, gadgets and a workbench',Leatherworking:'Leather and mail from skins',Tailoring:'Cloth gear and bags',Herbalism:'Herbs for alchemists',Mining:'Ore and stone · Includes a Mining Pick',Skinning:'Leather from beasts · Includes a Skinning Knife'}[p]}</small></div>${U.btn('learn', p, 'Learn', 'alt', G.PROFS[p] === 'craft' && c.lvl < 5)}</div>`).join('')}</div>${c.lvl < 5 ? '<p class="lead">Crafting professions open at level 5.</p>' : ''}` : ''}${U.desktop?.active?'':others(c)}`;
};
// Your other characters craft for you while they wait in a city with an auction house
const others = c => { const l = G.road.workers(G.acct).filter(w => w !== c); return G.acct.chars.length < 2 ? '' : `<h3>Your other characters</h3>${l.length ? `<div class="list">${l.flatMap(w => Object.keys(w.prof).filter(p => G.PROFS[p] !== 'gather' && p !== 'Fishing').map(p => `<button type="button" class="row" data-a="alt" data-v="${w.id}:${p}"><span class="m"><b>${U.nm(w.name)}</b>, ${p} ${w.prof[p].s}<small>${w.job ? 'Busy' : 'Free to work'} at ${e(U.at(w.at).n)}</small></span><b aria-hidden="true">›</b></button>`)).join('')}</div>` : '<p class="lead">None of them is in a city with an auction house. Leave one there and it can make things for you.</p>'}`; };
const working = c => { const l = G.acct.chars.filter(w => w.job && w.job.n > w.job.done); return l.length ? `<h3>In the workshop</h3>${l.map(w => { const j = w.job, r = G.RECIPES[j.r], on = G.road.parked(w), k = on ? Math.min(j.n, (c.t - j.t0) / j.T) : j.done; return `<div class="note">${U.bar(k / j.n, `${e(r.n)}, ${w === c ? 'you' : U.nm(w.name)}`, `${Math.floor(k)} of ${j.n}`)}<small class="dim">${on ? k >= j.n ? 'Done' : `${U.dur((j.n - k) * j.T)} left` : 'Waiting until they are back in town'}</small></div>`; }).join('')}${G.road.parked(c) && l.some(w => G.road.parked(w) && Math.floor((c.t - w.job.t0) / w.job.T) > w.job.done) ? U.btn('jobget', '', 'Collect what is ready') : ''}` : ''; };
const job = (c, p, w = c) => {
  if(U.desktop?.active&&c.trip?.home){const owner=c===w;c=chest(c);if(owner)w=c;}
  const s = w.prof[p], t = w === c && G.nextTier(c, p), rec = G.RECIPES.filter(r => r.p === p), nodes = G.NODES.filter(x => x.p === p), kn = rec.filter(r => r.sk <= s.s && (!r.favor || w.done['rec:' + r.n])).reverse(), soon = rec.filter(r => r.sk > s.s).slice(0, 4), f = U.f.rf || (U.desktop?.active?'all':'can'), list = f === 'can' ? kn.filter(r => G.road.makeable(c, w, r)) : f === 'up' ? kn.filter(r => G.skillColor(s.s, r.sk, p) !== 'gray') : kn;
  return `<div class="head"><button type="button" class="arr" data-a="own" data-v="" aria-label="Back to all skills">‹</button><div><h2>${p}</h2>${w === c ? '' : `<small>${U.nm(w.name)} works with the materials in your chest</small>`}</div></div>${U.bar(s.s / s.cap, 'Skill', `${s.s} / ${s.cap}`)}
  ${G.tools[p]?`<p class="lead">${G.toolNeeded(c,p)?'Pack your '+G.tools[p]+' in Bags at the inn.':G.tools[p]+' · In your bag'}</p>`:''}
  ${t ? `<div class="note head"><div><b>${t.n}</b>, up to ${t.cap}<small>${s.s < t.skill ? `Needs skill ${t.skill}. ` : ''}${c.lvl < t.lvl ? `Needs level ${t.lvl}. ` : ''}${U.money(t.cost)}</small></div>${U.btn('train', p, 'Train', '', !t.ok)}</div>` : ''}
  ${nodes.length && w === c ? `<h3>Where to gather</h3><div class="list">${nodes.map(x => { const i = G.NODES.indexOf(x), on = c.trip && c.ph && c.ph.n === x.n, no = x.s > s.s, col = G.skillColor(s.s, x.s, p); return `<div class="row ${on ? 'on' : ''}"><div class="m"><b class="${COLN[col]}">${e(x.n)}</b><small>Skill ${x.s}${x.lv > c.lvl + 8 ? `, too dangerous before level ${x.lv - 8}` : ''}. ${x.y.map(y => `${e(y.n)}${y.c < 100 ? ` ${y.c}%` : ''}`).join(', ')}</small></div>${on ? '<b>Here</b>' : U.btn('node', i, 'Go', 'alt', no || !!G.toolNeeded(c,p) || x.lv > c.lvl + 8)}</div>`; }).join('')}</div>` : ''}
  ${rec.length ? `<h3>Recipes</h3>${U.chips('set', 'rf:' + f, [['rf:can','Can make now'],['rf:up','Gives skill'],['rf:all','All known']])}<div class="list">${list.map(r => { const k = U.desktop?.active?capacity(c,w,r):G.road.makeable(c, w, r), it = G.item(r.n); return `<button type="button" class="row" data-a="sheet" data-v="rec:${r.id}"><span class="ic q${it.q}">${G.icon(it)}</span><span class="m"><b class="${COLN[G.skillColor(s.s, r.sk, p)]}">${e(r.n)}</b>${k ? ` × ${n(k)}` : ''}${U.desktop?.active?`<small>${duration(cycle(w,r))} · ${n(3600*r.q/cycle(w,r))} units/h · ${G.count(c,r.n)} stored</small>`:''}<small>${r.re.map(x => `${G.count(c, x.n)}/${x.c} ${e(x.n)}`).join(', ')}</small></span><b aria-hidden="true">›</b></button>`; }).join('') || `<p style="padding:12px 0">${f === 'can' ? 'You are missing materials for everything you know. Gather some, or buy them at the auction house.' : 'Nothing here gives skill any more. Train the next rank.'}</p>`}</div>${soon.length ? `<p class="lead">Next: ${soon.map(r => `${e(r.n)} at ${r.sk}`).join(', ')}.</p>` : ''}` : ''}`;
};
U.sheets.rec = (c, v) => { const r = G.RECIPES[+v], it = G.item(r.n), alt = G.acct.chars.find(x => x.id === U.f.pw), w = alt && alt.prof[r.p] ? alt : c, k = G.road.makeable(c, w, r), T = G.craftTime(w, r) * 3, no = !G.road.parked(c) ? 'You can make things at any inn.' : w.job && w.job.n > w.job.done ? `${w === c ? 'You are' : U.nm(w.name) + ' is'} already making something.` : ''; return U.head(`<span class="q${it.q}">${e(r.n)}</span>`, `${r.p} ${r.sk}${r.q > 1 ? `, makes ${r.q}` : ''}, ${T < 60 ? `${Math.round(T)} seconds` : U.dur(T)} each`, `<span class="ic q${it.q}">${G.icon(it)}</span>`) + U.lines(it) + (U.desktop?.active?batchPlan(c,w,r):'') + (['food','potion','bandage','elixir'].includes(r.kind)?
    (w.done['made:'+r.n]?'<h3>Keep supplied</h3><p>Replace your standing order. Use stored ingredients only. Keep one of each raw meat.</p><div class="btns">'+[4,12,20].map(k=>U.btn('stock',w.id+':'+r.id+':'+k,'Keep '+k,'alt')).join('')+'</div>':'<p>Finish one to unlock a standing order.</p>'):'') + (U.desktop?.active?'':`<div class="list">${r.re.map(x => { const m = G.MATS[x.n], h = G.count(c, x.n); return `<div class="row" style="min-height:48px">${U.ico(x.n)}<div class="m">${U.link(x.n)}${m && m.buy ? `<small>Bought for you at ${U.money(m.buy)}</small>` : ''}</div><b class="${h >= x.c || (m && m.buy) ? '' : 'bad'}">${n(h)} of ${x.c}</b></div>`; }).join('')}</div>${no ? `<p class="note">${no}</p>` : `<p class="lead">${w === c ? 'You keep working while you stay at the inn, and pick it up again when you are back.' : `${U.nm(w.name)} works on this while you are out.`}</p>`}<div class="btns">${[1, 5, 20].filter(x => x === 1 || k >= x).map(x => U.btn('make', `${r.id}:${x}`, `Make ${x}`, x > 1 ? 'alt' : '', !k || no)).join('')}${k > 1 ? U.btn('make', `${r.id}:${k}`, `Make all ${n(Math.min(200, k))}`, 'alt', no) : ''}</div>`); };
Object.assign(U.acts, {
  learn:(p, c) => { if(G.tools[p]&&!G.road.parked(c))throw Error('Reach an inn first.'); if (G.learnProf(c, p)) { U.f.pr = p; U.toast(`Learned ${p}`); U.save(); } }, train:(p, c) => { G.trainTier(c, p); U.save(); }, node:(i, c) => { const nd = G.NODES[+i], p = U.nodePlace(c, nd.p, nd); if (!p) throw Error('No such place within reach. Travel to another inn first.'); if (c.trip) return U.order('order', {orders:{goal:nd.p}}).then(() => U.order('go', {place:p.i})).then(() => U.acts.goto('adv:now')); U.f.o = {...c.duty, goal:nd.p, place:p.i}; U.f.outv = ''; U.show('out'); }, own:v => { U.f.pr = v; U.f.pw = ''; }, alt:v => { const i = v.indexOf(':'); U.f.pw = v.slice(0, i); U.f.pr = v.slice(i + 1); },
  stock:async v=>{const [crafter,r,target]=v.split(':');await U.order('stock',{crafter,r:+r,target:+target});U.close();U.f.pr='';},
  cityBatch:async v=>{const [key,crafter]=v.split(':');await U.order('cityBatch',{crafter,key});U.toast('City order started');},
  supplyCity:async key=>{await U.order('supplyCity',{key});U.toast('Delivered to the city');},
  make:(v, c) => { const [r, k] = v.split(':').map(Number), alt = G.acct.chars.find(x => x.id === U.f.pw), w = alt && alt.prof[G.RECIPES[r].p] ? alt : c; return U.order('job', {crafter:w.id, r, n:Math.min(200, k)}).then(() => { U.close(); U.toast('Started'); }); },
});

// ---------- camp ----------
const kits = ['n_4102','n_4103','n_4104'];
U.views.camp = c => {
  const on = c.camp && c.camp.until > c.t, cd = c.campcd > c.t, kit = [...kits].reverse().find(k => c.bag[k]), mine = Object.keys(c.bag).filter(id => G.CONS[id] && G.CONS[id].kind === 'camp'), near = nearby(c);
  return `<h2>${on ? `Camp buff, ${U.dur(c.camp.until - c.t)} left` : 'Make camp'}</h2>${on ? `<p>${c.camp.obj.map(o => U.fxText(G.CAMPFX[o](c.lvl)) || {rest:'Rested XP', elixir:'Elixirs last longer', repair:'No repair costs', salvage:'Salvage', tan:'Tanning rack', cloth:'More cloth from humanoids'}[o] || o).join('. ')}.</p>` : ''}<p class="lead">A campfire holds one feature from each player. You place yours, and the camps other players have lit recently add theirs.</p>
  <h3>Campfire</h3><p>${kit ? `You have ${c.bag[kit]} × ${U.link(kit)}, which holds ${G.CONS[kit].slots} features.` : `You need a campfire kit. ${G.RECIPES.find(r => r.n === kits[0]).p} makes them.`}</p>
  <h3>Your feature</h3>${mine.length ? `<div class="chips">${mine.map(id => `<button type="button" data-a="set" data-v="cf:${e(id)}" aria-pressed="${U.f.cf === id}">${e(id)}</button>`).join('')}</div>${mine.includes(U.f.cf) ? `<p>${e(G.CONS[U.f.cf].note || '')}</p>` : ''}` : '<p class="lead">None in your bags. Every profession can craft at least one from skill 20.</p>'}
  <h3>Camps nearby</h3>${near.length ? `<ul style="margin:0;padding-left:20px">${near.map(x => `<li><b>${e(x.o)}</b> from ${U.nm(x.n)}</li>`).join('')}</ul>` : '<p class="lead">No other player has lit one in the last two hours.</p>'}
  ${U.btn('mkcamp', '', cd ? `Ready in ${U.dur(c.campcd - c.t)}` : 'Light the fire', '', cd || !kit)}`;
};
const nearby = c => N.camps.filter(x => x.uid !== N.uid && x.t > Date.now() - 72e5);
U.acts.mkcamp = (v, c) => { const id = c.bag[U.f.cf] ? U.f.cf : '', m = G.makeCamp(c, id, nearby(c).map(x => x.b)); if (m) throw Error(m); if (id) N.shareCamp(c, {buff:G.CONS[id].buff, n:id}).catch(() => {}); U.save(); };

// ---------- trade camp (Waylaid Crates) ----------
U.views.trade = c => {
  const o = G.crates(c), rec = G.RECIPES.filter(r => r.favor), i = G.REPS.findIndex(r => r[0] === G.repOf(c)), nx = G.REPS[i + 1];
  return `<h2>${G.repOf(c)} with the trade camp</h2>${nx ? U.bar((c.rep - G.REPS[i][1]) / (nx[1] - G.REPS[i][1]), `Next: ${nx[0]}`, `${n(c.rep)} / ${n(nx[1])}`) : ''}<p>You have <b>${n(c.favor)} Merchant's Favor</b>. ${(c.st.crates || 0) < 3 ? `Fill ${3 - (c.st.crates || 0)} more to be hired, for 3,000 reputation and 25 Favor.` : ''}</p>
  <h3>Waylaid crates</h3>${o.length ? `<div class="list">${o.map((x, i) => { const [m, q] = x.a.split('*'), T = G.CRATES[x.t], h = G.count(c, m); return `<div class="row">${U.ico(m)}<div class="m"><b>${T[0]} crate</b>: ${q} ${U.link(m)}<small>You have ${n(h)}. Pays ${U.money(T[3])}, ${T[2]} reputation, ${T[4]} Favor</small></div>${x.d ? '<b class="good">Filled</b>' : U.btn('crate', i, 'Fill', 'alt', h < +q)}</div>`; }).join('')}</div><p class="lead">Three new crates arrive every four hours. The next are due in ${U.dur((c.cr.k + 1) * 14400 - c.t)}.</p>` : '<p class="note">Crates start at level 10.</p>'}
  <h3>Recipes for Favor</h3><div class="list">${rec.map(r => `<div class="row"><div class="m">${U.link(r.n)}<small>${r.p} ${r.sk}, ${r.favor} Favor</small></div>${c.done['rec:' + r.n] ? '<b class="good">Known</b>' : U.btn('favor', r.id, 'Buy', 'alt', c.favor < r.favor || !c.prof[r.p])}</div>`).join('')}</div>`;
};
U.acts.crate = (i, c) => { G.fillCrate(c, +i); U.save(); }; U.acts.favor = (i, c) => { const r = G.RECIPES[+i]; if (c.favor >= r.favor) { c.favor -= r.favor; c.done['rec:' + r.n] = 1; U.save(); } };

// ---------- auction house ----------
// The broker is a computer trader with poor prices, there so a quiet market still works. Players should always beat it.
const broker = it => it.mat && it.g !== 'vendor' ? {sell:Math.max(4, Math.round(it.v * (it.v >= 2000 ? 8 : 6))), buy:Math.max(1, Math.round(it.v * 1.1))} : null;
G.broker = broker;
const live = (side, id) => N.ah.filter(a => a.side === side && a.left > 0 && a.exp > Date.now() && (!id || a.item === id)).sort((a, b) => side === 'sell' ? a.price - b.price || a.at - b.at : b.price - a.price || a.at - b.at);
const CATS = [['all','Everything',() => 1],['gear','Gear',i => i.slot],['up','My upgrades',(i, c) => { const u = i.slot && G.upgrade(c, i.id); return u && u.can && u.pct > 1; }],['ore','Mining',i => /ore|stone|bar|gem/.test(i.g)],['herb','Herbs',i => i.g === 'herb'],['skin','Leather and cloth',i => /leather|cloth/.test(i.g)],['ench','Enchanting',i => i.g === 'dust' || (i.cons && i.cons.kind === 'ench')],['cons','Consumables',i => i.cons && i.cons.kind !== 'ench'],['food','Food and fish',i => /fish|meat/.test(i.g) || (i.cons && i.cons.kind === 'food')]];
const off = () => N.state === 'solo' ? '<p class="note">You are playing offline from other players, so only the broker is trading. Open the game signed in to use the player market.</p>' : N.state === 'connecting' ? '<p class="note">Connecting to the player market…</p>' : N.state === 'readonly' ? '<p class="note">You can look at the player market here, but only people invited as editors of this page can trade on it.</p>' : '';
U.views.browse = c => {
  const cat = CATS.find(x => x[0] === (U.f.cat || 'all')), q = (U.f.ahq || '').trim().toLowerCase(), ids = new Set(live('sell').map(a => a.item).concat(live('buy').map(a => a.item))), player = new Set(ids); for (const m in G.MATS) if (broker(G.item(m))) ids.add(m);
  let l = [...ids].filter(id => { const it = G.item(id); return cat[2](it, c) && (!q || G.t(it.n).toLowerCase().includes(q)); }).sort((a, b) => player.has(b) - player.has(a) || G.t(G.item(a).n).localeCompare(G.t(G.item(b).n))); const more = l.length - 60; l = l.slice(0, 60);
  return `<h2>Auction house</h2>${off()}${away(c)}<form class="head"><input type="text" id="ahq" aria-label="Search items" placeholder="Search items" value="${e(U.f.ahq || '')}" autocomplete="off" enterkeyhint="search"><button type="button" class="btn" data-a="noop">Search</button></form>${U.chips('set', 'cat:' + cat[0], CATS.map(x => ['cat:' + x[0], x[1]]))}
  ${q || cat[0] !== 'all' ? U.btn('clearMarket', '', 'Clear search and filters', 'alt') : ''}
  <div class="list">${l.map(id => { const it = G.item(id), s = live('sell', id), b = live('buy', id), br = broker(it), h = G.count(c, id); return `<button type="button" class="row" data-a="sheet" data-v="book:${e(id)}"><span class="ic q${it.q}">${G.icon(it)}</span><span class="m"><b class="q${it.q}">${e(it.n)}</b><small>${s.length ? `${n(s.reduce((a, x) => a + x.left, 0))} for sale` : br ? 'Broker only' : 'None for sale'}${b.length ? `, ${n(b.reduce((a, x) => a + x.left, 0))} wanted` : ''}${h ? `, you have ${n(h)}` : ''}</small></span><b>${s[0] || br ? U.money(Math.min(s[0] ? s[0].price : 1e12, br ? br.sell : 1e12)) : ''}</b></button>`; }).join('') || '<p class="lead" role="status">No items match. Try another name or category.</p>'}</div>${more > 0 ? `<p class="lead">${more} more. Search to narrow it down.</p>` : ''}<p class="lead">Sellers pay a 5% cut, as in the real auction house.</p>`;
};
U.acts.clearMarket = () => { U.f.ahq = ''; U.f.cat = 'all'; };
U.acts.noop = () => { if (document.activeElement) document.activeElement.blur(); };
U.sheets.book = (c, id) => {
  const it = G.item(id), br = broker(it), s = live('sell', id), b = live('buy', id), h = G.count(c, id), gear = !!it.slot, row = (a, side) => { const me = a.by === N.uid, broke = a.broker, k = [1, 5, 20, a.left].filter((x, i, l) => x <= a.left && l.indexOf(x) === i).slice(0, 4).filter(x => gear ? x === 1 : 1); return `<div class="row" style="flex-wrap:wrap"><div class="m"><b>${U.money(a.price)}</b>${gear ? '' : ' each'}<small>${broke ? 'Broker' : `${n(a.left)} ${side === 'sell' ? 'from' : 'wanted by'} ${me ? 'you' : U.nm(a.who)}`}</small></div><div class="btns">${me ? '' : (broke ? gear ? [1] : [1, 5, 20] : k).map(x => U.btn(side === 'sell' ? 'buy' : 'fill', `${a.id}:${x}:${a.price}:${id}`, side === 'sell' ? `Buy ${x}` : `Sell ${x}`, 'alt', side === 'sell' ? c.gold < x * a.price : h < x || !U.canTrade(c, id))).join('')}</div></div>`; };
  const S = s.slice(0, 6).concat(br ? [{broker:1, id:'npc', price:br.sell}] : []).sort((a, b) => a.price - b.price), B = b.slice(0, 6).concat(br ? [{broker:1, id:'npc', price:br.buy}] : []).sort((a, b) => b.price - a.price);
  return U.head(`<span class="q${it.q}">${e(it.n)}</span>`, `${it.kind}, you have ${n(h)}`, `<span class="ic q${it.q}">${G.icon(it)}</span>`) + U.lines(it) + `<h3>For sale</h3><div class="list">${S.map(a => row(a, 'sell')).join('') || '<p style="padding:10px 0">No one is selling this.</p>'}</div><h3>Buy orders</h3><div class="list">${B.map(a => row(a, 'buy')).join('') || '<p style="padding:10px 0">No one has asked for this.</p>'}</div>${N.state === 'online' ? `<div class="btns">${U.canTrade(c, id) ? U.btn('ordsell', id, 'List mine for sale', '', !h) : ''}${G.bindsOnPickup(it) ? '' : U.btn('ordbuy', id, 'Place a buy order', 'alt')}</div>` : ''}`;
};
U.acts.ordsell = id => { U.f.side = 'sell'; delete U.f.pq; prices(''); U.show('post', id); }; U.acts.ordbuy = id => { U.f.side = 'buy'; delete U.f.pq; prices(''); U.show('post', id); };
const prices = v => { U.f.pg = U.f.ps = U.f.pc = v; };
const unit = () => Math.round((+U.f.pg || 0) * 1e4 + (+U.f.ps || 0) * 100 + (+U.f.pc || 0));
U.sheets.post = (c, id) => {
  const it = G.item(id), buy = U.f.side === 'buy', h = G.count(c, id); if (N.state !== 'online') return U.head(e(it.n)) + off() + (broker(it) && h ? U.btn('book', id, 'Sell to the broker instead') : '');
  if (U.f.pid !== id + U.f.side) { U.f.pid = id + U.f.side; const best = live('sell', id)[0], br = broker(it), p = buy ? Math.round((br ? br.buy : it.v) * 2) : best ? Math.max(it.v, best.price - (best.by === N.uid ? 0 : 1)) : br ? Math.round(br.sell * .8) : it.v * 4; U.f.pg = Math.floor(p / 1e4) || ''; U.f.ps = Math.floor(p / 100) % 100 || ''; U.f.pc = p % 100 || ''; U.f.pq = buy ? (it.slot ? 1 : 20) : it.slot ? 1 : h; U.f.ph = '24'; }
  const u = unit(), q = Math.max(1, Math.floor(+U.f.pq || 1)), dep = G.deposit(it, q, +U.f.ph), tot = u * q;
  return U.head(buy ? 'Place a buy order' : 'List for sale', e(it.n), `<span class="ic q${it.q}">${G.icon(it)}</span>`) + `${it.slot ? '' : `<label>How many${buy ? '' : ` (you have ${n(h)})`}<input type="number" id="pq" min="1" max="${buy ? 9999 : h}" inputmode="numeric" data-c="noop" value="${e(U.f.pq)}"></label>`}
  <fieldset style="border:0;padding:0;margin:0"><legend style="font-weight:700;padding:0">Price${it.slot ? '' : ' for one'}</legend><div class="three">${[['pg','Gold'],['ps','Silver'],['pc','Copper']].map(([k, l]) => `<label>${l}<input type="number" id="${k}" min="0" inputmode="numeric" data-c="noop" value="${e(U.f[k])}"></label>`).join('')}</div></fieldset>
  <div>${U.chips('set', 'ph:' + U.f.ph, [['ph:12','12 hours'],['ph:24','1 day'],['ph:48','2 days']])}</div><p>${buy ? `You pay ${U.money(tot)} now. Anything unfilled is refunded.` : `Deposit ${U.money(dep)}, not refunded. If it all sells you get ${U.money(tot * (1 - G.CUT))}.`}</p>${U.btn('post', id, buy ? 'Place the order' : 'List it', '', !u || (buy ? c.gold < tot : c.gold < dep || q > h))}`;
};
U.acts.book = id => U.show('book', id);
const nobiz = c => { if (c.test) throw Error('Test characters cannot trade with players.'); };
Object.assign(U.acts, {
  async post(id, c) { nobiz(c); const it = G.item(id), buy = U.f.side === 'buy', q = Math.max(1, Math.min(9999, Math.floor(+U.f.pq || 1))), u = unit(), hrs = +U.f.ph || 24, dep = G.deposit(it, q, hrs); if (u < 1) throw Error('Set a price first.');
    if (buy) { if (c.gold < u * q) throw Error('Not enough gold.'); c.gold -= u * q; } else { if (!U.canTrade(c, id) || c.gold < dep || !G.take(c, id, q)) throw Error('You cannot list that.'); c.gold -= dep; }
    try { await N.post(c, buy ? 'buy' : 'sell', id, q, u, hrs); } catch (err) { if (buy) c.gold += u * q; else { c.gold += dep; G.give(c, id, q, 1); } throw err; }
    U.f.pid = ''; U.toast(buy ? 'Order placed' : 'Listed'); U.close(); U.tab = 'mkt'; U.sub.mkt = 'mine'; U.save(1); },
  async buy(v, c) { const [a, q, p, ...r] = v.split(':'), id = r.join(':'), k = +q, cost = k * +p; if (c.gold < cost) throw Error('Not enough gold.'); if (a !== 'npc') nobiz(c); c.gold -= cost; if (a !== 'npc') try { await N.trade(a, k, +p); } catch (err) { c.gold += cost; throw err; } G.give(c, id, k, 1); G.log(c, `Bought ${k} ×`, '', cost, id); U.toast(`Bought ${k} ${G.item(id).n}`); U.save(1); },
  async fill(v, c) { const [a, q, p, ...r] = v.split(':'), id = r.join(':'), k = +q, pay = Math.floor(k * +p * (a === 'npc' ? 1 : 1 - G.CUT)); if (a !== 'npc') nobiz(c); if (!U.canTrade(c, id) || !G.take(c, id, k)) throw Error('You do not have that many.'); if (a !== 'npc') try { await N.trade(a, k, +p); } catch (err) { G.give(c, id, k, 1); throw err; } c.gold += pay; G.log(c, `Sold ${k} ×`, '', pay, id); U.toast(`Sold ${k} ${G.item(id).n}`); U.save(1); },
  async collect(id, c) { await take(c, id, 0); }, async cancel(id, c) { await take(c, id, 1); },
  async collectall(v, c) { for (const a of mine().filter(ripe)) await take(c, a.id, 0); },
});
const mine = () => (N.mine || N.ah.filter(a => a.by === N.uid)).sort((a, b) => b.at - a.at), ripe = a => a.due > 0 || a.exp < Date.now() || a.left <= 0;
U.mail = () => N.state === 'online' ? mine().filter(ripe).length : 0;
const take = async (c, id, cancel) => { nobiz(c); const d = await N.collect(id, cancel), it = G.item(d.item); if (d.side === 'sell') { const g = Math.floor(d.due * (1 - G.CUT)); if (g) { c.gold += g; G.log(c, 'Auction sold:', 'good', g, d.item); } if (d.end && d.left) G.give(c, d.item, d.left, 1); } else { if (d.due) { G.give(c, d.item, d.due, 1); G.log(c, `Buy order delivered ${d.due} ×`, 'good', 0, d.item); } if (d.end && d.left) c.gold += d.left * d.price; } U.toast('Collected from your mailbox'); U.save(1); };
const away = c => c.trip || c.fly ? '<p class="note">You can look, but you need to be at an inn to trade.</p>' : '';
U.views.mine = c => { const m = mine(), r = m.filter(ripe); return `<h2>My auctions</h2>${off()}${r.length ? `<div class="note head"><div><b>You have mail</b> from ${r.length} auction${r.length > 1 ? 's' : ''}</div>${U.btn('collectall', '', 'Collect all')}</div>` : ''}<div class="list">${m.map(a => `<div class="row">${U.ico(a.item)}<div class="m">${U.link(a.item)}<small>${a.side === 'sell' ? 'Selling' : 'Buying'} ${n(a.left)} at ${U.money(a.price)}, ${a.exp < Date.now() ? 'ended' : `${U.dur((a.exp - Date.now()) / 1000)} left`}${a.due ? `. ${a.side === 'sell' ? `Sold ${U.money(a.due)}` : `${n(a.due)} delivered`}` : ''}</small></div>${ripe(a) ? U.btn('collect', a.id, 'Collect') : U.btn('cancel', a.id, 'Cancel', 'alt')}</div>`).join('') || '<p style="padding:12px 0">You have nothing listed. Open an item in your bags and choose “Sell to players”.</p>'}</div>`; };

// ---------- vendors ----------
U.views.shop = c => {
  const m1 = 90e4, ride = 900e4, r = (t, d, a, v, cost, no, has) => `<div class="row"><div class="m"><b>${t}</b><small>${d}</small></div>${has ? '<b class="good">Yours</b>' : U.btn(a, v, U.money(cost), 'alt', no || c.gold < cost)}</div>`;
  return `<h2>Vendors</h2>${away(c)}<p class="lead">Thread, vials and flux are bought for you as you craft.</p><div class="list">${r('Riding mount', 'Level 40. Travel 35% faster between fights', 'mount', 1, m1, c.lvl < 40, c.mount >= 1)}${r('Epic mount', 'Level 60. Travel 55% faster', 'mount', 2, ride + 200e4, c.lvl < 60 || !c.mount, c.mount >= 2)}${r('Dual specialization', 'Level 40. Keep two talent sets and swap for free', 'dual', '', 50e4, c.lvl < 40, c.dual)}</div>`;
};
U.acts.mount = (v, c) => { const cost = v === '1' ? 90e4 : 1100e4; if (c.gold >= cost) { c.gold -= cost; c.mount = +v; c._d = 1; U.save(); } }; U.acts.dual = (v, c) => { if (c.gold >= 50e4) { c.gold -= 50e4; c.dual = 1; U.save(); } };
// Nothing out in the wild can be sold or banked: that is what the way home is for
for (const k of ['post','buy','fill','collect','cancel','collectall','crate','favor','mount','dual','vend','vendall','junk','dis','sellah']) { const f = U.acts[k]; if (f) U.acts[k] = (v, c, el) => { if (c.trip || c.fly) throw Error('You need to be at an inn for that.'); return f(v, c, el); }; }
}
