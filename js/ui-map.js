// The map: every place in the world at its real position and distance, in yards. And the weekly war.
{
const G = globalThis.WI, U = G.ui, e = U.e, n = U.n, X = G.road, $ = id => document.getElementById(id), at = U.at;
const LAND = {forest:[62, 92, 52], autumn:[128, 86, 40], snow:[150, 168, 176], night:[44, 78, 88], plains:[134, 128, 62], desert:[158, 112, 66], gloom:[70, 74, 58], jungle:[34, 88, 62], marsh:[62, 80, 62], swamp:[62, 80, 62], fire:[104, 48, 36], hyjal:[92, 116, 62], sky:[120, 150, 158]};
const CON = {d0:'#93a19c', d1:'#8fdc7c', d2:'#f5d86a', d3:'#ff9f55', d4:'#ff7059'}, WORLDS = [['0', 'n_5449'], ['1', 'n_5450'], ['2991', 'n_4']];
const cont = z => String(G.CONT[z]), inWorld = w => G.PLACE.filter(p => cont(p.z) === w);
const cv = document.createElement('canvas'); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Map. Choose Nearby for a list of places.'); cv.tabIndex = -1; const g = cv.getContext('2d');
const V = {w:'', x:0, y:0, k:.07, pick:null}; let base = {}, W = 0, H = 0, drag = 0;
const sx = p => (-p.y - V.x) * V.k + W / 2, sy = p => (-p.x - V.y) * V.k + H / 2;

// Atlas axes are in yards. Reconstruct the world position across wild-site
// rebases, including the five metres between a stop and its field origin.
const traveler = c => {
  const leg=X.transit(c),t=c.trip;
  const pos=leg?X.travelPose(c):t?.phase==='walk' ? X.walkPose(c) : t?.roam || t?.fieldPos;
  if (!pos) return at(t ? t.at : c.at);
  const site=pos.air?pos.at:t.at,o=X.origin(site);
  if(G.hollows?.level(site,pos.x))return {...at(site),x:-(o.z+G.hollows.bySite(site).door.z)/.9144,y:-(o.x+G.hollows.bySite(site).door.x)/.9144};
  return {x:-(o.z+pos.z)/.9144, y:-(o.x+pos.x)/.9144, z:at(site).z};
};
// Map and HUD read the same public objectives as the journal. Looking up a
// route must never change the active quest zone, party orders or field pin.
const desktop=()=>!!U.desktop?.active;
const localZone=c=>at(c.trip?.at??c.at)?.z;
const titleOf=p=>e(G.t(p.n));
const objective=(c,zone=localZone(c))=>{
  const story=G.story(c,zone),arc=story?null:G.frontier(c,zone),z=G.ZONE[zone];
  const next=story?.next||(!story&&!arc&&z&&G.zoneOK(c,z)?X.questPlace(c,zone):null);
  const journal=story||arc,points=[];
  let title=journal?.title,line='',fraction=0,progress='';
  if(story?.solved){
    line='Story complete';fraction=1;
    points.push({p:at(story.home),role:'Home'});
  }else if(arc){
    const pending=c.trip?.evidence?.[zone]?.length||Object.keys(c.trip?.proofs||{}).some(k=>k.startsWith('case:'+zone+':'));
    for(const i of arc.places||[arc.place])if(at(i))points.push({p:at(i),role:'Evidence'});
    line=pending?'Secure evidence at a friendly inn':points.length?'Investigate '+G.t(points[0].p.n):'Recorded at the inn';
    if(pending){
      const inn=X.nearestInn(c,c.trip.at);
      if(inn)points.unshift({p:at(inn.i),role:'Bank evidence'});
    }
  }else if(next?.p){
    const {q,p}=next,need=q.s.need??14,count=G.huntProgress(c,z,q),ready=q.s.leader&&count>=need;
    title=G.t(q.n);
    line=ready?'Defeat '+G.t(q.s.leader):q.s.leader?G.t(q.s.aim[0][1]):'Local victories';
    fraction=count/need;
    progress=ready?'Leader':count+' / '+need;
    points.push({p,role:ready?'Leader':'Quest'});
    if(story&&story.index===story.boss){
      if(!story.found)points.push({p:at(story.site),role:'Optional clue'});
      else points.push({p:at(story.home),role:'Clue found'});
    }
  }else if(story){
    line='Keep training to pick up the trail';
  }else return null;
  return {zone,title,line,fraction,progress,points,journal,story,quest:next?.q};
};
const objectiveText=o=>`<strong>${e(o.title)}</strong><div class="atlasProgress"><span>${e(o.line)}</span><b>${e(o.progress)}</b></div>
  ${o.progress?'<div class="atlasMeasure"><i style="width:'+Math.min(100,o.fraction*100)+'%"></i></div>':''}`;
U.desktopObjective=c=>{
  if(c.trip?.roam)return '';
  const o=objective(c);
  if(!o)return '';
  const p=o.points[0]?.p;
  return `<section class="atlasObjective" aria-label="Quest tracker">
    <div class="atlasCap"><span>${p?titleOf(p):e(G.t(o.zone))}</span>${o.story?'<b>'+Math.min(o.story.index+1,o.story.beats.length)+' / '+o.story.beats.length+'</b>':''}</div>
    ${objectiveText(o)}
    <div class="atlasButtons"><button type="button" data-a="desk" data-v="story">Journal</button>
      <button type="button" data-a="desk" data-v="map">Map</button>
    </div></section>`;
};
const pointButtons=o=>o.points.map(({p,role})=>
  `<button type="button" class="atlasPoint" data-a="atlasLocate" data-v="${p.i}" aria-pressed="${V.pick===p.i}">
    <small>${role}</small><b>${titleOf(p)}</b></button>`).join('');
const storySheet=U.sheets.story;
U.sheets.story=(c,id)=>{
  const original=storySheet(c,id);
  if(!desktop()||U.sheet?.[0]==='story')return original;
  const o=objective(c,G.ZONE[id]?id:localZone(c));
  if(!o)return original;
  if(!o.journal){
    const pay=G.questPay(c,o.quest);
    return `<section class="atlasJournal"><div class="atlasCap">${e(G.t(o.zone))}</div>
      ${objectiveText(o)}
      <p>Quest ${o.quest.i+1} · ${pay.xp?n(pay.xp)+' XP · ':''}${U.money(pay.gold)}</p>
      <div class="atlasStops" aria-label="Locate on map">${pointButtons(o)}</div>
    </section>`;
  }
  return `<section class="atlasJournal"><div class="atlasCap">${e(G.t(o.zone))}</div><h2>${e(o.journal.title)}</h2>
    ${o.story?'<p>'+e(o.story.speaker)+'</p>':''}
    ${o.progress?objectiveText(o):''}
    ${o.points.length?'<div class="atlasStops" aria-label="Locate on map">'+pointButtons(o)+'</div>':''}
    </section>`+original;
};
const focusPlace=p=>{
  V.owner=U.c.id;V.pick=p.i;V.w=cont(p.z);V.x=-p.y;V.y=-p.x;V.k=.16;
};
U.acts.atlasLocate=(id,c,source)=>{
  if(!at(+id)||id==='')return;
  if(source?.tagName==='SELECT')source.blur();
  focusPlace(at(+id));
  U.desktop.open('map');
  draw();
};
const catalog=new Map();
const placeOptions=w=>{
  if(!catalog.has(w)){
    const places=inWorld(w).sort((a,b)=>G.t(a.n).localeCompare(G.t(b.n)));
    catalog.set(w,places.map(p=>`<option value="${p.i}">${titleOf(p)} · ${e(G.t(p.z))}</option>`).join(''));
  }
  return catalog.get(w);
};
const atlasSidebar=c=>{
  const o=objective(c),from=c.trip?.at??c.at;
  const p=at(V.pick)??(o?.points.find(x=>cont(x.p.z)===V.w)?.p)??(cont(at(from).z)===V.w?at(from):null);
  let detail='';
  if(p){
    const route=!c.fly&&!c.trip?.roam&&X.route(c,from,p.i,!!c.trip);
    const timing=c.fly?'In transit':c.trip?.roam?'On foot':from===p.i?'Current stop':route?U.dur(X.travelTime(c,route))+' from this stop':'No local route';
    const arc=G.story(c,p.z)||G.frontier(c,p.z);
    detail=`<div class="atlasDest"><div class="atlasCap">${e(G.t(p.z))}</div><strong>${titleOf(p)}</strong>
      <p>${timing} · ${G.risky(c,p.z)?'<b class="bad">Contested</b>':'Protected'}</p>
      ${U.btn('sheet','place:'+p.i,c.trip?.roam?'Inspect & track':'Inspect destination','alt')}
      ${arc&&p.z!==o?.zone?U.btn('sheet','story:'+p.z,e(arc.title),'alt'):''}
    </div>`;
  }
  return `<aside class="atlasSide">
    <select data-c="atlasLocate" aria-label="Locate a place"><option value="">Find a place…</option>${placeOptions(V.w)}</select>
    ${detail}
    ${o?'<div class="atlasLocal"><div class="atlasCap">Local objective</div>'+objectiveText(o)+
      '<div class="atlasStops">'+pointButtons(o)+'</div>'+U.btn('sheet','story','Open journal','alt')+'</div>':''}
  </aside>`;
};

let pin;
U.fieldPin = c => c.trip?.roam && pin?.owner===c.id && pin.since===c.trip.since ? pin.id : null;
U.acts.fieldAtlas = (v,c) => { home(c); if(desktop())U.desktop.open('map');else U.acts.tab('map'); };
U.acts.trackSite = (v,c) => {
  if (!c.trip?.roam || !X.land(c.trip.at).sites.some(s=>s.id===+v)) return;
  pin=U.fieldPin(c)===+v ? null : {owner:c.id,since:c.trip.since,id:+v};
  U.close(); if(desktop())U.desktop.close('map');else U.acts.tab('adv');
};
const trackOption = (c,p) => {
  const s=X.land(c.trip.at).sites.find(s=>s.id===p.i);
  if (!s) return '<p class="note">No overland waypoint here.</p>';
  const o=X.origin(c.trip.at), r=c.trip.roam, d=Math.hypot(s.x-o.x-r.x,s.z-o.z-r.z);
  return U.btn('trackSite',p.i,U.fieldPin(c)===p.i?'Clear waypoint':'Track on foot · '+n(Math.ceil(d))+' m','cta');
};

// The land, painted once for each world: soft ground in each zone's own colour, a shore, and some relief
const paintBase = w => {
  if (base[w]) return base[w]; const P = inWorld(w), pad = 1500, x0 = Math.min(...P.map(p => -p.y)) - pad, x1 = Math.max(...P.map(p => -p.y)) + pad, y0 = Math.min(...P.map(p => -p.x)) - pad, y1 = Math.max(...P.map(p => -p.x)) + pad, k = Math.min(.16, 1700 / Math.max(x1 - x0, y1 - y0));
  const c = document.createElement('canvas'); c.width = Math.ceil((x1 - x0) * k); c.height = Math.ceil((y1 - y0) * k); const land = c.cloneNode(), q = land.getContext('2d'), o = c.getContext('2d'), X = p => (-p.y - x0) * k, Y = p => (-p.x - y0) * k; q.lineCap = 'round';
  const ground = p => LAND[(G.ZONE[p.z] || {}).look] || LAND.forest, rgb = (a, f = 1, al = 1) => `rgba(${a.map(v => Math.round(v * f)).join()},${al})`;
  for (const [r, f] of [[760, .62], [640, .86]]) for (const p of P) { q.fillStyle = q.strokeStyle = rgb(ground(p), f); q.beginPath(); const jag = 14; for (let i = 0; i <= jag; i++) { const a = i / jag * 6.283, s = r * k * (1 + .16 * Math.sin(p.i * 3.7 + i * 2.3) + .1 * Math.sin(p.i + i * 5.1)); q.lineTo(X(p) + Math.cos(a) * s, Y(p) + Math.sin(a) * s); } q.fill(); q.lineWidth = r * 1.15 * k; for (const [b, yd] of p.to) if (yd < 2600 && cont(at(b).z) === w) { const h = at(b); q.beginPath(); q.moveTo(X(p), Y(p)); q.lineTo((X(p) + X(h)) / 2, (Y(p) + Y(h)) / 2); q.stroke(); } }
  { // relief: many small ridges lit from the upper left
    q.globalCompositeOperation = 'source-atop'; let s = 7; const R = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 5200; i++) { const p = P[Math.floor(R() * P.length)], x = X(p) + (R() - .5) * 1500 * k, y = Y(p) + (R() - .5) * 1500 * k, r = (18 + R() * 60) * k; q.fillStyle = 'rgba(0,0,0,.13)'; q.beginPath(); q.moveTo(x - r, y + r * .7); q.lineTo(x + r * .3, y - r); q.lineTo(x + r, y + r * .8); q.fill(); q.fillStyle = 'rgba(255,250,220,.075)'; q.beginPath(); q.moveTo(x - r, y + r * .7); q.lineTo(x + r * .3, y - r); q.lineTo(x + r * .1, y + r * .6); q.fill(); } q.globalCompositeOperation = 'source-over'; }
  for (const [b, col] of [[46, 'rgba(70,170,180,.5)'], [16, 'rgba(150,220,220,.5)'], [5, 'rgba(0,0,0,.8)']]) { o.shadowColor = col; o.shadowBlur = b; o.drawImage(land, 0, 0); } o.shadowBlur = 0; o.filter = 'blur(1.2px)'; o.drawImage(land, 0, 0); o.filter = 'none';
  return base[w] = {c, x0, y0, k};
};
const dot = (x, y, r, fill, line) => { g.beginPath(); g.arc(x, y, r, 0, 6.29); g.fillStyle = fill; g.fill(); if (line) { g.lineWidth = 1.5; g.strokeStyle = line; g.stroke(); } };
const label = (s, x, y, size, col, font = '"Source Sans 3",sans-serif', w = 700) => { g.font = `${w} ${size}px ${font}`; g.textAlign = 'center'; g.lineWidth = 3.5; g.lineJoin = 'round'; g.strokeStyle = 'rgba(4,12,15,.85)'; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y); };
const draw = () => {
  const c = U.c; if (!c || !cv.isConnected) return; const r = cv.parentNode.getBoundingClientRect(), pr = Math.min(3, devicePixelRatio || 1); if (r.width !== W || r.height !== H || cv.width !== Math.round(r.width * pr)) { W = r.width; H = r.height; cv.width = Math.round(W * pr); cv.height = Math.round(H * pr); }
  const leg=X.transit(c),here = leg ? leg.to : c.trip ? c.trip.at : c.at; if (!V.w) home(c); const P = inWorld(V.w), B = paintBase(V.w), k = V.k; g.setTransform(pr, 0, 0, pr, 0, 0);
  g.fillStyle = '#071820'; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = 'high'; g.drawImage(B.c, (B.x0 - V.x) * k + W / 2, (B.y0 - V.y) * k + H / 2, B.c.width / B.k * k, B.c.height / B.k * k);
  // the front line of the weekly war
  const F = desktop()?G.war:X.warTick(c.t), zones = {}; for (const p of P) (zones[p.z] = zones[p.z] || []).push(p);
  if (zones[F.region]) { const z = zones[F.region], x = z.reduce((a, p) => a + sx(p), 0) / z.length, y = z.reduce((a, p) => a + sy(p), 0) / z.length, R = 2100 * k, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, F.front > 0 ? 'rgba(60,120,230,.42)' : 'rgba(220,60,40,.42)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, 2 * R, 2 * R); }
  function roadLine(p,q){
    if(!X.path(p.i,q.i))return g.lineTo(sx(q),sy(q));
    X.trace(p.i,q.i,0,(x,z)=>g.lineTo((x/.9144-V.x)*k+W/2,(z/.9144-V.y)*k+H/2));
  }
  g.lineCap = 'round'; g.setLineDash([5, 6]); g.strokeStyle = 'rgba(245,230,190,.42)'; g.lineWidth = 1.6; for (const p of P) for (const [b] of p.to) if (b > p.i && cont(at(b).z) === V.w) { const q = at(b), a = sx(p), d = sy(p), f = sx(q), h = sy(q); if (Math.max(a, f) < -20 || Math.min(a, f) > W + 20 || Math.max(d, h) < -20 || Math.min(d, h) > H + 20) continue; g.beginPath(); g.moveTo(a, d); roadLine(p,q); g.stroke(); } g.setLineDash([]);
  for(const l of c.fly?.legs||[]){
    const a=at(l.from),b=at(l.to);
    if(l.vessel&&l.end>c.t){
      g.strokeStyle=l===leg?'#ffdf91':'#a5cae1';g.lineWidth=2.5;
      g.beginPath();let fresh=true;
      for(let i=0;i<=160;i++){
        const p=X.vesselPose(l,l.t0+l.sec*i/160),o=X.origin(p.at);
        if(String(o.world)!==V.w)continue;
        g[fresh?'moveTo':'lineTo'](((o.x+p.x)/.9144-V.x)*k+W/2,((o.z+p.z)/.9144-V.y)*k+H/2);
        fresh=false;
      }
      g.stroke();continue;
    }
    if(l.end<=c.t||cont(a.z)!==V.w||cont(b.z)!==V.w)continue;
    g.strokeStyle=l===leg?'#ffdf91':'#a5cae1';g.lineWidth=2.5;
    g.beginPath();g.moveTo(sx(a),sy(a));g.lineTo(sx(b),sy(b));g.stroke();
  }
  const goal = c.trip?.roam ? null : V.pick != null ? V.pick : c.trip && c.trip.go != null ? c.trip.go : null; if (goal != null) { const r = X.route(c, here, goal, !!c.trip); if (r) { g.strokeStyle = '#ffd98a'; g.lineWidth = 3; let p = at(here); for (const l of r.legs) { const q = at(l.to); if (cont(p.z) === V.w && cont(q.z) === V.w) { g.setLineDash(l.by === 'fly' ? [3, 8] : []); g.beginPath(); g.moveTo(sx(p), sy(p)); if(l.by==='fly')g.lineTo(sx(q),sy(q));else roadLine(p,q); g.stroke(); } p = q; } g.setLineDash([]); } }
  const used = [], room = (x, y, w, h) => { const b = [x - w / 2, y - h, x + w / 2, y + 3]; if (used.some(u => b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1])) return false; used.push(b); return true; };
  const quest = desktop()?objective(c)?.points.find(x=>x.role!=='Home')?.p:!c.duty || c.duty.goal === 'quests' ? X.aim(c) : null, seen = P.filter(p => { const x = sx(p), y = sy(p); return x > -30 && x < W + 30 && y > -30 && y < H + 30; }), rank = p => desktop()&&p.i===V.pick ? -1 : p.i === here ? 0 : quest && p === quest ? 1 : X.activeGrave(c) && c.grave.at === p.i ? 1 : p.k === 'city' ? 2 : G.isInn(p) ? 3 : p.k === 'door' ? 5 : 4;
  // zone names first when far out, places first when close in
  if (k < .062) for (const z in zones) { const l = zones[z], x = l.reduce((a, p) => a + sx(p), 0) / l.length, y = l.reduce((a, p) => a + sy(p), 0) / l.length, Z = G.ZONE[z], s = G.t(z); g.font = '400 16px Spectral,Georgia,serif'; if (x > -40 && x < W + 40 && room(x, y, g.measureText(s).width + 6, 18)) { label(s, x, y, 16, '#f7efd8', 'Spectral,Georgia,serif', 400); if (Z && room(x, y + 15, 50, 14)) label(`${Z.lo} to ${Z.hi}`, x, y + 15, 13, CON[U.con(c, Math.min(Z.hi, Math.max(Z.lo, c.lvl)))]); } }
  for (const p of seen.sort((a, b) => rank(b) - rank(a))) { const x = sx(p), y = sy(p), big = k > .05 ? 1 : .7;
    if (G.isInn(p)) { const ok = G.welcome(c, p), s = (p.k === 'city' ? 9 : 7) * big, col = ok ? '#f0c05a' : '#8a3a30'; g.fillStyle = '#081418'; g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.moveTo(x - s, y + s * .8); g.lineTo(x - s, y - s * .2); g.lineTo(x, y - s * 1.1); g.lineTo(x + s, y - s * .2); g.lineTo(x + s, y + s * .8); g.closePath(); g.fill(); g.stroke(); if (p.k === 'city') dot(x, y + 1, 2.4, col); }
    else if (p.k === 'door') { const s = 7 * big; g.fillStyle = '#1b1030'; g.strokeStyle = '#c69bff'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - s * .8, y + s * .8); g.lineTo(x - s * .8, y); g.arc(x, y, s * .8, Math.PI, 0); g.lineTo(x + s * .8, y + s * .8); g.closePath(); g.fill(); g.stroke(); }
    else dot(x, y, 4.6 * big, p.k === 'pass' ? '#5b6665' : CON[U.con(c, p.lv)], '#081418'); }
  if (quest && cont(quest.z) === V.w) { const x = sx(quest), y = sy(quest); g.strokeStyle = '#ffd23d'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, 11, 0, 6.29); g.stroke(); label('!', x, y - 14, 20, '#ffd23d', 'Spectral,Georgia,serif'); }
  if(desktop()&&V.pick!=null){
    const p=at(V.pick),x=sx(p),y=sy(p);
    g.beginPath();g.arc(x,y,15,0,Math.PI*2);g.strokeStyle='#88f1de';g.lineWidth=2;g.stroke();
  }
  if (X.activeGrave(c) && cont(at(c.grave.at).z) === V.w) { const p = at(c.grave.at); label('✝', sx(p) + 13, sy(p) + 5, 18, '#ff8a75'); }
  const target=U.fieldPin(c);
  if (target!=null && cont(at(target).z)===V.w) {
    const p=at(target);
    g.strokeStyle='#7ffae7'; g.lineWidth=2; g.beginPath(); g.arc(sx(p),sy(p),12,0,Math.PI*2); g.stroke();
  }
  { const p = traveler(c); if (cont(p.z) === V.w) { let x = sx(p), y = sy(p); const t = c.trip, m = t && t.phase === 'walk' && !X.walkPose(c) ? [p, at(t.to), (c.t - t.from) / Math.max(1, t.end - t.from)] : null; if (m && cont(m[0].z) === cont(m[1].z)) { const f = Math.max(0, Math.min(1, m[2])); x = sx(m[0]) + (sx(m[1]) - sx(m[0])) * f; y = sy(m[0]) + (sy(m[1]) - sy(m[0])) * f; } const q = g.createRadialGradient(x, y, 2, x, y, 22); q.addColorStop(0, 'rgba(255,190,90,.8)'); q.addColorStop(1, 'rgba(255,150,40,0)'); g.fillStyle = q; g.fillRect(x - 22, y - 22, 44, 44); dot(x, y, 6.5, '#fff6e0', '#a85a10'); if (t && t.hunted) { g.strokeStyle = '#ff6b55'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, 15, 0, 6.29); g.stroke(); } } }
  if (k >= .045) for (const p of seen.sort((a, b) => rank(a) - rank(b))) { if (k < .062 && rank(p) > 2) continue; const s = G.t(p.n), x = sx(p), y = sy(p) + (desktop()&&p.i===V.pick?31:22); g.font = '700 14px "Source Sans 3",sans-serif'; if (room(x, y, g.measureText(s).width + 4, 15)) label(s, x, y, 14, desktop()&&p.i===V.pick?'#9ffae9':G.isInn(p) ? G.welcome(c, p) ? '#ffe0a0' : '#e08a7a' : '#e3ebe4'); }
};
const home = c => { V.owner=c.id;V.pick=null; const p = traveler(c); V.w = cont(p.z); V.x = -p.y; V.y = -p.x; V.k = .085; };
const clampView = () => { const B = paintBase(V.w), lo = Math.min(W / (B.c.width / B.k), H / (B.c.height / B.k)); V.k = Math.max(lo * .9, Math.min(.3, V.k)); V.x = Math.max(B.x0, Math.min(B.x0 + B.c.width / B.k, V.x)); V.y = Math.max(B.y0, Math.min(B.y0 + B.c.height / B.k, V.y)); };
const zoom = (f, x = W / 2, y = H / 2) => { const a = V.x + (x - W / 2) / V.k, b = V.y + (y - H / 2) / V.k; V.k *= f; clampView(); V.x = a - (x - W / 2) / V.k; V.y = b - (y - H / 2) / V.k; clampView(); draw(); };
{ // one finger moves, two fingers zoom, a tap opens a place
  const P = new Map(); let moved = 0, gap = 0; const spot = ev => { const r = cv.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
  cv.addEventListener('pointerdown', ev => { try { cv.setPointerCapture(ev.pointerId); } catch (x) {} P.set(ev.pointerId, spot(ev)); moved = P.size === 1 ? 0 : 99; gap = 0; U.hold = 1; });
  cv.addEventListener('pointermove', ev => { const o = P.get(ev.pointerId); if (!o) return; const q = spot(ev); if (P.size === 1) { V.x -= (q[0] - o[0]) / V.k; V.y -= (q[1] - o[1]) / V.k; moved += Math.abs(q[0] - o[0]) + Math.abs(q[1] - o[1]); clampView(); } P.set(ev.pointerId, q); if (P.size === 2) { moved = 99; const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) zoom(d / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); gap = d; } if (!drag) drag = requestAnimationFrame(() => { drag = 0; draw(); }); });
  const up = ev => { const q = P.get(ev.pointerId); P.delete(ev.pointerId); gap = 0; if (!P.size) U.hold = 0; if (!q || moved > 9 || ev.type !== 'pointerup') return; let b = null; for (const p of inWorld(V.w)) { const d = Math.hypot(sx(p) - q[0], sy(p) - q[1]); if (d < 30 && (!b || d < b[0])) b = [d, p]; } if (b) { V.pick = b[1].i; draw(); if(desktop()) U.paint(1); else U.show('place', b[1].i); } }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', ev => { ev.preventDefault(); zoom(Math.exp(-ev.deltaY * .0016), ...spot(ev)); }, {passive:false});
}
const near = c => { const from = c.trip ? c.trip.at : c.at; return G.PLACE.map(p => ({p, r:X.route(c, from, p.i, !!c.trip)})).filter(x => x.r && x.p.k === 'wild' && Math.abs(x.p.lv - c.lvl) < 6).sort((a, b) => a.r.sec - b.r.sec).slice(0, 8); };
U.views.map = c => { if (!V.w||V.owner!==c.id)home(c); const canvas=`<div id="map"><div id="mapkey">${WORLDS.map(([k, l]) => `<button type="button" data-a="world" data-v="${k}" aria-pressed="${V.w === k}">${l}</button>`).join('')}<button type="button" data-a="mapme" data-v="">Find me</button><button type="button" data-a="mapz" data-v="1.5" aria-label="Zoom in">+</button><button type="button" data-a="mapz" data-v=".67" aria-label="Zoom out">−</button></div></div>
  `;
  if(desktop())return `<div class="atlasLayout">${canvas}${atlasSidebar(c)}</div><small class="atlasHint">Choose a site to inspect it. Drag to pan or scroll to zoom.</small>`;
  return canvas+`<p class="lead">${c.trip?.roam?'Tap a place to track it on foot. Use a signpost for automatic travel.':'Tap a place to plan a route.'} Drag to move the map and pinch or scroll to zoom.</p>`; };
U.views.nearby = c => `<h2>Good places near you</h2><p class="lead">Hunting grounds for your level, nearest first. The gold multiplier shows how much more you earn farther from an inn.</p><div class="list">${near(c).map(({p, r}) => `<button type="button" class="row" data-a="sheet" data-v="place:${p.i}"><span class="m"><b>${e(G.t(p.n))}</b><small><span class="${U.con(c, p.lv)}">${p.lo} to ${p.hi}</span>, ${e(G.t(p.z))}, ${p.i === (c.trip ? c.trip.at : c.at) ? 'you are here' : U.dur(r.sec)}</small></span><b class="gold">×${X.pay(c, p).toFixed(2)}</b></button>`).join('') || '<p style="padding:12px 0">Nothing for your level within reach on foot. Travel from an inn.</p>'}</div>`;
U.after.map = () => { const m = $('map'); if (m && cv.parentNode !== m) m.prepend(cv); if (!desktop()&&U.sheet == null) V.pick = null; draw(); };
Object.assign(U.acts, {world:v => { const c = U.c, P = inWorld(v); V.w = v; V.pick=null; const h = at(c.trip ? c.trip.at : c.at); if (cont(h.z) === v) home(c); else { const l = P.filter(p => G.isInn(p) && G.welcome(c, p)), q = l[0] || P[0]; V.x = -q.y; V.y = -q.x; V.k = .035; clampView(); } }, mapme:(v, c) => home(c), mapz:v => zoom(+v)});
if (document.fonts) document.fonts.ready.then(() => draw());

// ---------- one place ----------
const KIND = {city:'City', inn:'Inn', ah:'Town with an auction house', wild:'Wilds', pass:'Pass', door:'Dungeon entrance'};
U.sheets.place = (c, v) => {
  const p = at(+v), ok = G.welcome(c, p), inn = G.isInn(p), risky = G.risky(c, p.z), from = c.trip ? c.trip.at : c.at, r = X.route(c, from, p.i, !!c.trip), here = from === p.i && !(c.trip && c.trip.phase === 'walk'), th = X.threat(c, p), nodes = Object.keys(G.PROFS).filter(k => G.PROFS[k] === 'gather' || k === 'Fishing').map(k => c.prof[k] && X.nodeAt(c, p, k)).filter(Boolean), q = X.aim(c) === p, near = X.nearestInn(c, p.i);
  const story=G.story(c,p.z)||G.frontier(c,p.z);
  const local=story?U.btn('sheet','story:'+p.z,e(story.title)+'<small>'+e(story.body||story.entry?.[0]||story.ending)+'</small>','alt'):'';
  return U.head(e(G.t(p.n)), `${KIND[p.k]}, ${e(G.t(p.z))}${inn ? ok ? '' : '. They would not let you in' : ''}`) + local + (q ? '<p class="note"><b class="gold">Your next quest is here.</b></p>' : '') + (G.lore('places', p.n) || G.lore('places', p.z) ? `<p class="quip">${G.lore('places', p.n) || G.lore('places', p.z)}</p>` : '') +
  `${inn ? '' : `<p>${U.mood(c, p)}</p>`}<div class="stats"><div><span>From where you are</span><b>${here && c.trip?.roam ? 'Local stop' : here ? 'You are here' : r ? U.dur(X.travelTime(c,r)) : 'No way on foot'}</b></div>${inn ? '' : `<div><span>Nearest inn</span><b>${near ? `${U.dur(near.sec)} on foot` : 'none on foot'}</b></div><div><span>Pays</span><b class="gold">×${X.pay(c, p).toFixed(2)}</b></div><div><span>Enemy players</span><b class="${th > .3 ? 'bad' : ''}">${!risky ? 'none here' : G.online?.account ? 'Nearby rivals only' : th ? th > .5 ? `about ${th.toFixed(1)} an hour` : `1 in ${Math.round(1 / th)} hours` : 'none for now'}</b></div>`}</div>
  ${p.m.length ? `<h3>Creatures</h3><div class="list">${[...p.m].sort((a, b) => a[3] - b[3]).slice(0, 8).map(m => `<div class="row" style="min-height:44px"><div class="m"><b class="${U.con(c, m[4])}">${e(m[1])}</b><small>${m[3] === m[4] ? m[3] : `${m[3]} to ${m[4]}`} ${e(String(m[2]).toLowerCase())}${m[5] ? ', elite' : ''}${G.lore('creatures', m[1]) ? `. <i>${G.lore('creatures', m[1])}</i>` : ''}</small></div></div>`).join('')}</div>` : ''}
  ${nodes.length ? `<p>You could gather ${nodes.map(x => e(x.n)).join(' and ')} here.</p>` : ''}${p.d.length ? `<h3>${p.d.length > 1 ? 'Ways in' : 'The way in'}</h3><div class="btns">${p.d.map(d => U.btn('sheet', 'inst:' + d, e(d), 'alt')).join('')}</div>` : ''}
  ${c.trip?.roam ? trackOption(c,p) : here ? '' : c.fly ? '<p class="note">You are travelling. Land first.</p>' : c.trip ? U.btn('gohere', p.i, inn ? 'Bring it all home here' : 'Go here now', 'cta', !r || (inn && !ok)) : inn ? U.btn('flyto', p.i, `Travel here, ${U.dur(X.flySec(c, p.i))}`, 'cta', !ok) : U.btn('sheet', 'out:' + p.i, 'Set out here', 'cta', !r)}`;
};

// ---------- the war ----------
U.views.war = c => {
  const F = X.warTick(c.t), a = Math.round((F.front + 100) / 2), us = c.f === 'A' ? F.front : -F.front, mine = c.f === 'A' ? a : 100 - a, r = G.rankOf(c), RN = G.RANKS[c.f], nx = G.RANKH[r], pv = r ? G.RANKH[r - 1] : 0;
  return `<h2>The war for ${e(G.t(F.region))}</h2><p class="lead">One region is fought over each week. The side that holds it at the end earns 10% more there for the week after.${F.last ? ` Last week ${F.held === c.f ? 'your side' : 'the other side'} took ${e(G.t(F.last))}.` : ''}</p>
  <div><div class="front" role="img" aria-label="Your side holds ${mine}%"><i style="transform:scaleX(${(a / 100).toFixed(3)})"></i></div><div class="facts" style="justify-content:space-between"><span><b>n_5470</b> ${a}%</span><span><b>n_5472</b> ${100 - a}%</span></div></div><p>${us > 25 ? 'Your side is well ahead.' : us > 5 ? 'Your side has the edge.' : us > -5 ? 'It could go either way.' : us > -25 ? 'Your side is losing ground.' : 'Your side needs help.'} Winning fights against rival adventurers on the road pushes the line. Victories count double in the contested region.</p>
  <div class="btns">${c.trip ? '' : U.btn('sheet', 'garr', 'Give to the garrison')}${U.btn('mapz2', F.region, 'Show it on the map', 'alt')}</div>
  <h3>${r ? RN[r - 1] : 'No rank yet'}</h3>${r < 14 ? U.bar((c.honor - pv) / (nx - pv), `Next: ${RN[r]}`, `${n(c.honor)} / ${n(nx)} Honor`) : ''}<div class="big"><div><b>${n(c.st.pk || 0)}</b>players killed</div><div><b>${n(c.st.trips || 0)}</b>trips home</div><div><b>${U.money(c.st.best || 0)}</b>best haul</div></div>
  <h3>They remember you</h3>${(c.rivals || []).length ? `<p class="lead">These have beaten you and still have your things. Now and then one comes back for more.</p><div class="list">${c.rivals.map(f => `<div class="row"><div class="m"><b>${U.nm(f.n)}</b>, level ${f.lvl} ${G.CLASSES[f.cls].n}<small>Beat you ${f.wins > 1 ? `${f.wins} times` : 'once'}. Holds ${U.money(f.gold + X.worth(f.bag))} worth${Object.keys(f.bag).filter(id => G.item(id) && G.item(id).slot).slice(0, 3).map(id => ', ' + U.link(id)).join('')}</small></div></div>`).join('')}</div>` : '<p class="lead">Nobody holds a grudge yet. Anyone who beats you ends up here, with your gear, until you take it back.</p>'}`;
};
U.acts.mapz2 = z => { V.owner=U.c.id;V.pick=null; const p = G.placesIn(z)[0]; V.w = cont(p.z); const l = G.placesIn(z); V.x = -l.reduce((a, p) => a + p.y, 0) / l.length; V.y = -l.reduce((a, p) => a + p.x, 0) / l.length; V.k = .06; if(desktop())U.desktop.open('map');else U.sub.map = 'map'; };
}
