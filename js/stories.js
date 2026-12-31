// Regional stories decorate existing quest slots. No second quest counter.
{
const G=globalThis.WI,X=G.road,regions=G.stories={};
G.storyRegion=(zone,s)=>{
  const z=G.ZONE[zone];
  if(!z||regions[zone])throw Error('Unknown or duplicate story '+zone);
  regions[zone]={...s,zone};
  // Existing slots keep their identity, level, reward and mastery threshold.
  for(const [i,id] of Object.entries(s.targets||{})){
    const prey=z.all.find(m=>m[0]===id);
    if(!prey||prey[5])throw Error('Invalid story quarry '+id);
    for(const qs of Object.values(z.qs))if(qs[i]?.leader)qs[i].aim=[prey];
  }
};
G.frontier=(c,zone=G.PLACE[c.trip?.at??c.at]?.z)=>G.midgame?.view(c,zone)||G.endgame?.view(c,zone);
G.story=(c,zone=G.PLACE[c.trip?.at??c.at]?.z)=>{
  const s=regions[zone],z=G.ZONE[zone];
  if(!s||!G.zoneOK(c,z))return null;
  const index=c.zones[zone]||0,found=!!c.done['lead:'+zone];
  const next=X.questPlace(c,zone);
  return {...s,index,found,solved:index>=s.beats.length,entry:s.beats[index],next};
};
G.discover=(c,z,m,scouted=false)=>{
  if(c.trip?.phase==='walk')return;
  if(!scouted&&c.trip&&G.PLACE[c.trip.at]?.z===z.n){
    G.midgame?.kill?.(c,z,m);
    G.endgame?.kill?.(c,z,m);
  }
  const s=regions[z.n],t=c.trip,key='lead:'+z.n;
  if(!s||!t||t.at!==s.site||c.done[key]||!G.zoneOK(c,z)||(c.zones[z.n]||0)>s.boss)return;
  if(!scouted&&m.n!==G.PLACE[s.site].m.find(x=>x[0]===s.prey)?.[1])return;
  c.done[key]=1;
  t.discovery=s.clue;
  G.log(c,s.clue,'quest');
};
G.storyWin=(c,z,q)=>{
  G.midgame?.win?.(c,z,q);
  G.endgame?.win?.(c,z,q);
  const line=regions[z.n]?.beats[q.i]?.[1];
  if(!line)return;
  G.log(c,line,'quest');
  if(c.trip)(c.trip.chapters??=[]).push(line);
};
// An investigation is a single ordinary patrol pull. Only a victory earns
// evidence. Use the actual local creature even if the party outgrew it.
G.storyPrey=(c,stop)=>{
  const place=G.PLACE[stop],s=place&&G.story(c,place.z);
  if(!s||s.found||s.index!==s.boss||s.site!==stop)return null;
  return place.m.find(m=>m[0]===s.prey&&!m[5]);
};
G.storyDuel=(c,stop)=>{
  const s=G.story(c);
  return s&&s.found&&s.index===s.boss&&s.next?.q.s.leader&&s.next.p?.i===stop&&
    X.companyStops(c).some(p=>p.i===stop)&&G.huntTrial(c,G.ZONE[s.zone],s.next.q)!=='armed'?s:null;
};
G.road.storyTrail=(c,i)=>{
  const s=G.story(c),p=G.PLACE[i];
  return !!(s&&!s.solved&&p?.k==='wild'&&p.z===s.zone&&
    (i===s.next?.p?.i||i===s.site&&s.index===s.boss));
};
}
