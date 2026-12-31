// Observation reads the same character as the HUD. No order, input, clock or
// visibility changes are needed to watch the expedition.
{
const G=globalThis.WI,U=G.ui,X=G.road;
const overlay=document.createElement('section');
overlay.id='deskCinema';
overlay.setAttribute('aria-label','Observation mode');
overlay.hidden=true;
overlay.innerHTML=`<div class="watchReadout"><small></small><h2></h2><p></p><progress></progress></div>
  <aside class="watchDrop" hidden></aside>
  <div class="watchActions"><button type="button" data-a="watchLens"></button>
  <button type="button" data-a="deskWatch">Return to play <kbd>Esc</kbd></button></div>`;
document.body.append(overlay);
const [names,where,stats,bar]=overlay.firstElementChild.children;
const recent=overlay.querySelector('.watchDrop');
const [lens,back]=overlay.lastElementChild.children;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let hero,origin,frame=0,drifting=true;
function allowed(c){
  if(!U.desktop?.active||!G.stage?.on||!c||!U.dock()||U.sheet||U.tailor||U.fighting||
    G.shrine?.active||c.spoils||document.getElementById('app').hidden||
    document.querySelector('dialog[open],#kit.open,body.fighting'))return false;
  const t=c.trip;
  // Do not conceal an ambush, a manual pull, a decision or a handoff.
  if(t&&(t.hunted||t.cue||t.pick||t.find||t.roam||t.party?.story||t.party?.takeNext||
    t.party&&t.party.chapter!=='company'||t.phase==='fight'&&!t.pull?.auto||
    t.ahead&&!t.party&&X.mastery(c)?.on===false||c.F?.cue||c.F?.m?.strikeAt&&!c.F.m.struck))return false;
  return true;
}
function leave(){
  hero=null;cancelAnimationFrame(frame);
  G.stage.watchDrift=false;
  document.body.classList.remove('deskWatching');
  overlay.hidden=true;
  if(origin?.isConnected&&!U.sheet&&!U.fighting)origin.focus({preventScroll:true});
  origin=null;
}
// Safety checks run between ordinary HUD repaint ticks, even on a quiet road.
function safeFrame(){
  if(!hero)return;
  if(hero!==U.c?.id||!allowed(U.c)){ leave(); U.paint(1); return; }
  frame=requestAnimationFrame(safeFrame);
}
U.acts.deskWatch=(_,c,button)=>{
  if(hero){leave();return;}
  if(!allowed(c)){U.toast('Watch from the inn or a quiet stretch of road on orders.');return;}
  hero=c.id;origin=button||document.activeElement;
  document.body.classList.add('deskWatching');overlay.hidden=false;
  back.focus({preventScroll:true});safeFrame();
};
U.acts.watchLens=()=>{drifting=!drifting;};
U.watchPaint=c=>{
  if(!hero)return;
  if(!allowed(c)||hero!==c.id){leave();return;}
  G.stage.framing(0,0);
  const fixed=G.stage.calm||reduced.matches;
  G.stage.watchDrift=drifting&&!fixed;
  lens.hidden=!!fixed||!!c.fly;
  lens.textContent=drifting?'Steady camera':'Drifting camera';
  const t=c.trip,p=t?.party,leg=c.fly||(t?.phase==='walk'?t:null);
  const mate=G.acct.chars.find(w=>w.id===p?.mate);
  const place=G.PLACE[leg?.to??t?.at??c.at];
  const phase=leg?'Travelling':p?'Company patrol':t?G.stage.modeOf(c):'At the inn';
  names.textContent=[c.name,mate?.name].filter(Boolean).join(' & ')+'   ·   '+phase;
  where.textContent=G.t(place?.n||'Sherwood');
  const line=[];
  if(leg)line.push(U.dur(leg.end-c.t)+' to arrival');
  if(p)line.push(p.count+' / '+p.limit+' packs');
  if(t)line.push((t.kills||0)+' kills',U.n(t.xp||0)+' XP',U.n(c.gold)+' copper');
  else line.push('Level '+c.lvl,G.CLASSES[c.cls].n,U.n(c.gold)+' copper');
  if(!t&&c.job)line.push(G.t(G.RECIPES[c.job.r].n)+' × '+c.job.n);
  stats.textContent=line.join('   ·   ');
  // Only show the recorded outcome. The next encounter and its rewards
  // stay unknown. Skipping this banner cannot affect inventory.
  const drop=c.drops?.log?.at(-1);
  const row=t&&drop&&drop.t>=t.since&&c.t-drop.t<7&&drop.rows.find(r=>!r.lost&&G.item(r.id)?.q>=2);
  recent.hidden=!row;
  if(row){
    const it=G.item(row.id);
    U.put(recent,'<span class="ic q'+it.q+'">'+G.icon(it)+'</span><span><small>'+
      U.e(row.outcome||G.t(drop.name))+'</small><b class="q'+it.q+'">'+U.e(G.t(it.n))+'</b></span>');
  }
  const ratio=leg?(c.t-(leg.t0??leg.from))/(leg.end-(leg.t0??leg.from)):
    p?p.count/p.limit:c.xp/G.XP[c.lvl];
  bar.hidden=!Number.isFinite(ratio);
  if(!bar.hidden){
    bar.setAttribute('aria-label',leg?'Travel':p?'Patrol':'Level progress');
    bar.value=Math.max(0,Math.min(1,ratio));
  }
};
window.addEventListener('keydown',e=>{
  if(!hero||e.isComposing||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key==='Escape'){
    e.preventDefault();e.stopImmediatePropagation();leave();U.paint(1);
  }else if(!['Tab','Shift','Enter',' '].includes(e.key)){
    leave();U.paint(1);
  }
},true);
}
