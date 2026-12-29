// The compass and world map use the same north-up coordinates and road graph.
// Render once per stop, rather than regenerating the terrain every clock tick.
{
const G=WI, U=G.ui, maps=new Map();
U.compass=p=>{
  if(maps.has(p.i)) return maps.get(p.i);
  const pos=o=>[Math.round(80+(p.y-o.y)*.083),Math.round(80+(p.x-o.x)*.083)];
  let roads='', points='', trees='', seed=p.i+182;
  const r=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<95;i++) {
    const x=Math.round(160*r()),y=Math.round(160*r());
    trees+=`<path transform="translate(${x} ${y}) scale(${(.4+r()*.8).toFixed(2)})" d="M0 -9l-4 7 2 -1 -4 7 6 -2 6 2 -4 -7 2 1Z" fill="${i%3?'#314637':'#637043'}" stroke="#25372e" stroke-width=".8"/>`;
  }
  for(const o of G.PLACE){
    if(G.CONT[o.z]!==G.CONT[p.z]) continue;
    const [x,y]=pos(o); if(x< -100||x>260||y< -100||y>260) continue;
    for(const [i] of o.to){
      if(o.i>=i) continue;
      const [a,b]=pos(G.PLACE[i]);
      roads+=`M${x} ${y}Q${(x+a)/2+6} ${(y+b)/2-10} ${a} ${b}`;
    }
    points+=G.isInn(o)?`<path transform="translate(${x} ${y})" d="M-6 0L0 -6 6 0 5 5H-5Z" fill="#ffe396" stroke="#412d14" stroke-width="2"/>`:`<circle cx="${x}" cy="${y}" r="2.6" fill="#ffe9ad" stroke="#261b12"/>`;
  }
  const art=`<button class="compass" data-a="tab" data-v="map" aria-label="Open map"><svg viewBox="0 0 160 160" aria-hidden="true">
    <defs><radialGradient id="compassLight"><stop stop-color="#949357"/><stop offset="1" stop-color="#344733"/></radialGradient></defs>
    <circle cx="80" cy="80" r="80" fill="url(#compassLight)"/>${trees}
    <path d="${roads}" fill="none" stroke="#573c24" stroke-width="5"/><path d="${roads}" fill="none" stroke="#d8b575" stroke-width="2.5"/>${points}
    <circle cx="80" cy="80" r="74" stroke="#e0bc74" fill="none" stroke-dasharray="1 6.27" stroke-width="5"/>
    <circle cx="80" cy="80" r="13" fill="#141419af" stroke="#eecc6a"/>
    <path d="M80 68 88 89 80 85 72 89Z" fill="#fff4b4" stroke="#160d07" stroke-width="1.5"/>
  </svg><b>N</b></button>`;
  if(maps.size>20) maps.clear(); maps.set(p.i,art); return art;
};
U.field=c=>U.dock()&&c.trip&&!c.trip.hunted&&c.act?.t==='road';
U.sheets.journal=()=>U.head('Adventure')+U.subs.adv.slice(1).map(([s,n])=>U.btn('goto','adv:'+s,n,'alt')).join('');
}
