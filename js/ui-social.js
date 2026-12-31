// Social tab: armory, comparison, duels, rankings, chat.
{
const G = globalThis.WI, N = G.net, U = G.ui, e = U.e, n = U.n;
const solo = () => N.state === 'connecting' ? '<p class="note">Connecting…</p>' : N.state === 'online' ? '' : N.state === 'readonly' ? '<p class="note">You can watch here. To join in, ask the owner to invite you as an editor of this page.</p>' : '<p class="note">You are playing offline from other players. Open the game signed in to see them.</p>';
const role = r => r === 'heal' ? 'healer' : r === 'tank' ? 'tank' : 'damage';
const line = (a, right = '') => `<button type="button" class="row" data-a="sheet" data-v="insp:${e(a.uid + '/' + a.id)}"><span class="ring" style="--p:0;--q:0;color:${G.CLASSES[a.cls].col}">${a.lvl}</span><span class="m"><b>${U.nm(a.n)}</b>${a.uid === N.uid ? ' (yours)' : ''}<small>${e(G.t(G.RACES[a.race].n).replace(/ \(.*/, ''))} ${(G.SPECS[a.cls][a.spec] || G.SPECS[a.cls][0]).n} ${G.CLASSES[a.cls].n}</small></span><b>${right || `item level ${a.rate.il}`}</b></button>`;
const invite = () => N.state === 'online' && !G.online ? `<div class="note"><b>Play with friends</b><small style="display:block">Share this page and invite them as editors. They get their own characters and join this market, armory and chat.</small><claude-share style="--claude-height:44px"></claude-share></div>` : '';
U.views.armory = c => { const l = N.armory.filter(a => a.uid !== N.uid).sort((a, b) => b.at - a.at); return `<h2>Armory</h2>${solo()}<p class="lead">Inspect other players, compare gear, bring them to dungeons or challenge them to a duel.</p>${l.length ? `<div class="list">${l.map(a => line(a)).join('')}</div>` : '<p>No other players yet.</p>'}${invite()}<h3>Training yard</h3><p class="lead">Hired fighters of your level, for when nobody is around.</p><div class="btns">${[['Easy', .7], ['Even', 1], ['Hard', 1.35]].map(([t, k]) => U.btn('spar', k, t, 'alt')).join('')}</div>`; };
const find = v => N.armory.find(a => a.uid + '/' + a.id === v);
U.sheets.insp = (c, v) => {
  const a = find(v); if (!a) return U.head('Not found') + '<p>This character is no longer listed.</p>'; const my = {n:U.name(c), lvl:c.lvl, rate:G.myRate(c)}, self = a.uid === N.uid && a.id === c.id;
  const R = [['Item level', 'il'], ['Damage a second', 'dps'], ['Healing a second', 'hps'], ['Toughness', 'ehp']].map(([t, k]) => { const m = Math.max(my.rate[k], a.rate[k], 1); return `<div><b>${t}</b>${self ? '' : U.bar(my.rate[k] / m, 'You', k === 'il' ? my.rate[k] : n(my.rate[k]))}${U.bar(a.rate[k] / m, U.nm(a.n.split(' ')[0]), k === 'il' ? a.rate[k] : n(a.rate[k]), G.CLASSES[a.cls].col)}</div>`; }).join('');
  return U.head(U.nm(a.n), `Level ${a.lvl} ${e(G.RACES[a.race].n)} ${(G.SPECS[a.cls][a.spec] || G.SPECS[a.cls][0]).n} ${G.CLASSES[a.cls].n}, ${role(a.role)}`, `<svg viewBox="20 0 100 80" style="width:64px;height:52px" aria-hidden="true">${G.hero(a.race, a.cls, '')}</svg>`) + (self ? '' : `<div class="btns">${U.btn('duel', v, 'Duel')}</div>`) + R + (a.prof.length ? `<p>${a.prof.map(([p, s]) => `${p} ${Math.round(s)}`).join(', ')}. ${n(a.dung)} dungeon clears.</p>` : '') +
  `<h3>Gear${self ? '' : ' beside yours'}</h3><div class="list">${G.POS.filter(p => a.eq[p] || c.eq[p]).map(p => { const t = a.eq[p] && G.item(a.eq[p]), m = c.eq[p] && G.item(c.eq[p]); return `<div class="row" style="min-height:48px"><div class="m"><small>${G.POSN[p]}</small>${t ? `${U.link(t.id)} ${t.il}` : 'Empty'}${self ? '' : `<small>You: ${m ? `${U.link(m.id)} ${m.il}` : 'empty'}</small>`}</div></div>`; }).join('')}</div>`;
};
const fight = (c, foe, pic) => { const r = G.duel({n:U.name(c), lvl:c.lvl, rate:G.myRate(c)}, foe); if (r.win) c.st.duels = (c.st.duels || 0) + 1; U.duel = {foe, pic, r, t0:Date.now()}; U.show('duel'); clearInterval(U._di); U._di = setInterval(() => { if (!U.sheet || U.sheet[0] !== 'duel' || Date.now() - U.duel.t0 > 7000) clearInterval(U._di); U.paint(1); }, 120); };
U.acts.duel = (v, c) => { const a = find(v); if (a) fight(c, a, G.hero(a.race, a.cls, 'sword')); };
U.acts.spar = (v, c) => { const k = +v, L = c.lvl, R = Object.keys(G.RACES).filter(r => G.RACES[r].f !== c.f), race = G.util.pick(R), cls = G.util.pick(G.RACES[race].c.split(' ')), r = G.myRate(c); fight(c, {n:`${{.7:'Recruit',1:'Veteran',1.35:'Champion'}[k]} ${G.util.pick(['Dorrik','Senna','Varg','Ilse','Torm','Kesh'])}`, lvl:L, cls, rate:{dps:Math.max(r.dps, r.hps * .35) * k, hps:0, ehp:r.ehp * k}}, G.hero(race, cls, 'sword')); };
U.sheets.duel = c => { const D = U.duel, k = Math.min(1, (Date.now() - D.t0) / 5000), T = D.r.tape, i = Math.min(T.length - 1, Math.floor(k * T.length)), [a, b] = T[i], over = k >= 1; return U.head(over ? D.r.win ? 'You win the duel' : `${U.nm(D.foe.n)} wins the duel` : 'Duel', over ? `${T.length * 2} seconds` : 'Fighting…') + `<div style="position:relative;height:210px;border-radius:8px;overflow:hidden" class="fig">${U.thumb('plains')}<svg class="act me ${over && !D.r.win ? 'down' : ''}" viewBox="0 0 130 170">${U.heroOf(c)}</svg><svg class="act mob" style="transform:scaleX(-1)" viewBox="0 0 130 170"><g class="${over && D.r.win ? 'down' : ''}">${D.pic}</g></svg></div><div class="two"><div>${U.bar(a, U.nm(c.name), Math.round(a * 100) + '%', '#2f9a2b')}</div><div>${U.bar(b, U.nm(D.foe.n.split(' ').pop()), Math.round(b * 100) + '%', '#c22a1e')}</div></div>${over ? U.btn('close', '', 'Done') : ''}`; };

U.views.ranks = c => { const f = U.f.rk || 'il', K = {il:['Item level', a => a.rate.il, a => a.rate.il], lvl:['Level', a => a.lvl, a => a.lvl], dps:['Damage', a => a.rate.dps, a => n(a.rate.dps)], hps:['Healing', a => a.rate.hps, a => n(a.rate.hps)], honor:['Honor', a => a.honor, a => n(a.honor)], dung:['Dungeons', a => a.dung, a => n(a.dung)]}, l = [...N.armory].sort((a, b) => K[f][1](b) - K[f][1](a)).slice(0, 50); return `<h2>Rankings</h2>${solo()}${U.chips('set', 'rk:' + f, Object.entries(K).map(([k, v]) => ['rk:' + k, v[0]]))}<div class="list">${l.map((a, i) => line(a, `${i + 1}. ${K[f][2](a)}`)).join('') || '<p style="padding:12px 0">Characters appear here from level 2.</p>'}</div>`; };
U.views.chat = c => { const l = [...N.chat].sort((a, b) => a.t - b.t).slice(-60); return `<h2>Trade and general chat</h2>${solo()}<div class="chat">${l.map(m => `<p><b class="q1">${U.nm(m.n)}</b> <small>${new Date(m.t).toLocaleTimeString([], {hour:'numeric', minute:'2-digit'})}</small><br>${U.nm(m.x)}</p>`).join('') || '<p>Quiet in here. Say hello.</p>'}</div>${N.state === 'online' ? `<form class="head"><input type="text" id="say" maxlength="200" aria-label="Message" placeholder="Message" value="${e(U.f.say || '')}" autocomplete="off" enterkeyhint="send"><button type="button" class="btn" data-a="say">Send</button></form>` : ''}`; };
U.acts.say = async (v, c) => { const x = (U.f.say || '').trim(); if (!x) return; if (Date.now() - (U._said || 0) < 1500) throw Error('Slow down a little.'); U._said = Date.now(); await N.say(c, x); U.f.say = ''; };
}

// Keep the composer outside the frequently replaced road panel. Only player
// messages are sent to General. Local events never enter the network queue.
{
const G = WI, U = G.ui, N = G.net, $ = id => document.getElementById(id);
const chat = $('roadChat'), log = $('roadMessages'), input = $('roadSay');
U.roadChatVisible = () => innerWidth >= 900 && U.dock() && U.c && !$('app').hidden && !U.fighting;
const events = c => {
  const rows = [];
  for (const x of c.log || []) {
    if (x.k === 'loot' && x.id && !(G.item(x.id)?.q >= 3)) continue;
    if (!['loot','ding','bad','warn','good','quest'].includes(x.k)) continue;
    if (x.k === 'loot' && x.id && x.m === 'You receive loot:') {
      rows.push({at:x.t*1000, kind:x.k, html:`<b class="loot">Loot</b> ${U.link(x.id)}`});
      continue;
    }
    const kind = x.k === 'quest' ? 'Quest' : x.k === 'loot' ? 'Loot' : x.k === 'warn' || x.k === 'bad' ? 'Alert' : 'Event';
    rows.push({at:x.t*1000, kind:x.k, html:`<b class="${x.k}">${kind}</b> ${U.e(x.m)} ${x.id ? U.link(x.id) : ''}${x.g ? ' '+U.money(x.g) : ''}`});
  }
  // Materials appear in the drop ledger, while gear already has a log line.
  for (const d of c.drops?.log || []) for (const r of d.rows) {
    const it = G.item(r.id);
    if (!r.lost && it?.mat && it.q >= 3) rows.push({at:d.t*1000, kind:'loot', html:`<b class="loot">Loot</b> ${U.link(r.id)} × ${r.n}`});
  }
  return rows;
};
// The realm follows one channel at once. Never switch the legacy Trade,
// Zone or Whisper view back to General from a floating window.
const general = () => G.online ?
  (U.roadChatVisible() ? U.generalMessages() : G.online.chat.general || []).map(m=>({at:m.at,html:
    `<button class="nm" data-a="sheet" data-v="msg:${U.e(m.id)}">${U.nm(m.name)}</button> ${U.nm(m.text)}`})) :
  N.chat.map(m=>({at:m.t,html:`<b class="nm">${U.nm(m.n)}</b> ${U.nm(m.x)}`}));
const timestamp = new Intl.DateTimeFormat([], {hour:'2-digit',minute:'2-digit'});
const timeline = (rows,empty) => '<ol class="deskTimeline">'+rows.sort((a,b)=>b.at-a.at).slice(0,60)
  .map(m=>`<li><time>${timestamp.format(m.at)}</time><span>${m.html}</span></li>`).join('')+
  (rows.length?'':'<li class="lead">'+empty+'</li>')+'</ol>';
const roster = c => '<h3>Your heroes</h3><div class="list">'+G.acct.chars.map(h=>{
  const mate = c.trip?.party?.mate===h.id;
  const here = G.PLACE[mate?c.trip.at:h.trip?.at??h.at];
  const activity = mate?'Travelling with you':h.fly?'In transit':h.trip?'On expedition':h.job?'In the workshop':'At the inn';
  return `<div class="row"><span class="lv" style="color:${G.CLASSES[h.cls].col}">${h.lvl}</span>
    <span class="m"><b>${U.nm(U.name(h))}</b>${h.id===c.id?' · You':''}
    <small>${U.e(G.CLASSES[h.cls].n)} · ${activity}${here&&!h.fly?' · '+U.e(G.t(here.n)):''}</small></span></div>`;
}).join('')+'</div>';
U.views.social = c => {
  const online = N.state==='online', realm=online&&G.online;
  const options = [['events','Events'],...(online?[['general','General']]:[]),
    ...(realm?[['who','Online']]:[]),['heroes','Your heroes']];
  const view=options.some(([k])=>k===U.f.deskSocial)?U.f.deskSocial:online?'general':'events';
  const status = realm?'Realm connected':online?'Shared world':N.state==='connecting'?'Connecting…':N.state==='readonly'?'Read only':'Solo adventure';
  const info = realm && Number.isInteger(G.online.online)?U.n(G.online.online)+' online':online?'General chat':N.state==='solo'?'Local events only':'';
  let body;
  if(view==='heroes'){
    body=roster(c)+(G.road.parked(c)?U.btn('desk','company','Company & assignments','alt'):'');
  }else if(view==='who'){
    body=U.views.who(c)+U.btn('deskPeople','armory','Search the armory','alt');
  }else if(view==='general'){
    body='<p class="lead">General · newest first</p>';
    if(U.roadChatVisible())body+=`<form class="deskSay">
      <input maxlength="200" aria-label="Message General" placeholder="Write to General" autocomplete="off">
      <button class="btn" type="submit">Send</button></form>`;
    body+='<div class="deskGeneral">'+timeline(general(),'No messages in General yet.')+'</div>';
  }else{
    const key=U.f.eventFilter||'all';
    const list=events(c).filter(x=>key==='all'||(key==='alerts'?['warn','bad'].includes(x.kind):x.kind===key));
    body=U.chips('set','eventFilter:'+key,[['eventFilter:all','All'],['eventFilter:quest','Quests'],['eventFilter:loot','Rare loot'],['eventFilter:alerts','Alerts']])+
      timeline(list,'No matching events yet.');
  }
  return `<div class="deskPresence"><b>${status}</b><small>${info}</small></div>`+
    U.chips('set','deskSocial:'+view,options.map(([k,label])=>['deskSocial:'+k,label]))+
    (realm?U.btn('deskPeople','chat','Trade, zone & whispers','alt'):'')+body;
};
U.acts.deskPeople = v => {
  U.desktop.close('social');
  U.acts.goto('soc:'+v);
};
// Share one draft and one send lock between the HUD and the larger log.
// Drafts remain in the current character's UI only.
const compose = () => document.querySelector('[data-window=social] .deskSay input');
U.after.social = () => {
  const field=compose();
  if(!field)return;
  field.value=input.value;
  field.readOnly=field.form.querySelector('button').disabled=input.readOnly;
  field.oninput=()=>{input.value=field.value;};
  field.form.onsubmit=ev=>{
    ev.preventDefault();ev.stopPropagation();
    if(!U.roadChatVisible()||input.readOnly)return;
    input.value=field.value;
    $('roadCompose').requestSubmit();
  };
};
input.addEventListener('input',()=>{const field=compose();if(field)field.value=input.value;});
const heading = chat.querySelector('header button');
const fold=document.createElement('button');
fold.type='button';fold.className='deskFold';
fold.setAttribute('aria-controls','roadMessages roadCompose');
fold.onclick=()=>{
  chat.classList.toggle('folded');
  U.paintRoadChat(U.c);
};
$('roadChannel').after(fold);
let character;
U.paintRoadChat = c => {
  chat.hidden = !U.roadChatVisible();
  if (chat.hidden) return;
  const changed = character !== c.id;
  if (changed) { character = c.id; input.value = ''; }
  const connected = N.state === 'online',desktop=!!U.desktop?.active;
  $('roadCompose').hidden = !connected;
  $('roadChannel').textContent = connected ? 'General · Events' : G.online ? 'Connecting…' : 'Solo · Events';
  if(desktop!==heading.hasAttribute('data-social')){
    heading.toggleAttribute('data-social',!!desktop);
    heading.dataset.a=desktop?'desk':'goto';
    heading.dataset.v=desktop?'social':'soc:chat';
    heading.textContent=desktop?'People':'Chat ›';
  }
  const folded=chat.classList.contains('folded');
  fold.setAttribute('aria-expanded',String(!folded));
  fold.setAttribute('aria-label',folded?'Expand events':'Collapse events');
  fold.textContent=folded?'+':'−';
  const messages=general();
  // The window manager defers full redraws while a player is typing.
  // Update only the incoming text so the draft and caret stay untouched.
  const field=compose();
  if(field && document.activeElement===field){
    const thread=field.form.nextElementSibling;
    if(thread?.classList.contains('deskGeneral'))U.put(thread,timeline(messages,'No messages in General yet.'));
  }
  const rows=events(c).concat(messages);
  const bottom = changed || log.scrollHeight - log.scrollTop - log.clientHeight < 12;
  const html = rows.sort((a,b) => a.at-b.at).slice(-60).map(m => '<p>'+m.html+'</p>').join('');
  if (U.put(log,html || '<p>Rare drops and milestones appear here.</p>') && bottom) log.scrollTop = log.scrollHeight;
};
$('roadCompose').onsubmit = async ev => {
  ev.preventDefault();
  ev.stopPropagation();
  const c = U.c;
  const text = input.value.trim();
  if (!c || chat.hidden || !text || input.readOnly || N.state !== 'online') return;
  const button = ev.currentTarget.querySelector('button');
  const useWindow = !!document.activeElement.closest('.deskSay');
  input.readOnly = button.disabled = true;
  U.after.social();
  try {
    if (G.online) await U.sendGeneral(text);
    else await N.say(c,text);
    if (character === c.id) input.value = '';
    log.scrollTop = log.scrollHeight;
    U.paintRoadChat(U.c);
  } catch (error) {
    U.toast(error.message || 'Message could not be sent.');
  } finally {
    input.readOnly = button.disabled = false;
    U.after.social();
    if (!chat.hidden && !U.sheet && character === c.id) (useWindow && compose() || input).focus({preventScroll:true});
  }
};
input.addEventListener('keydown', ev => {
  if (ev.key === 'Escape') { ev.stopPropagation(); input.blur(); }
});
}
