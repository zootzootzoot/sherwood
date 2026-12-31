// Every witness is an existing local quarry. The first lead is knowledge.
// Corroborating evidence travels on the same trip as the rest of the haul.
{
const G=globalThis.WI;
const cases={
  n_8:{
    title:'The seventh sack',
    opening:'“The mill charged us for seven sacks,” says Ada at Watchman’s Hill. “I sewed six. Look for my blue stitch.”',
    trail:[53,363,'The runner’s tally has seven lines. The last weighs exactly as much as a child.'],
    proofs:[
      [54,374,'A school slate sewn in sacking lists six children and a hiding place.','Ada crosses out the names on the mill bill. Six children have seats at her table.'],
      [55,388,'A dock chit shows the seventh sack sailed full of stones. Six children signed for the boat.','Ada laughs. The children billed their kidnappers for the boat they escaped in.']
    ],
    close:'Ada stitches a seventh place mat for the next runaway. The mill bill hangs upside down in the window.'
  },
  n_11:{
    title:'The ferryman’s spare hand',
    opening:'Old Venn has two hands on the oars. A third knocks under the hull. “Three taps for a crossing. Four for a burial.”',
    trail:[71,510,'The Darkrunner’s cuff clicks against the ferry rail. The knocking answers in time.'],
    proofs:[
      [74,512,'A speaking tube runs under the jetty. Somebody is calling roll through the reeds.','Venn fits a horn to the ferry tube. Names carry across the water for the first time in years.'],
      [72,529,'The brute carries a roll of wax handprints. Every thumb bears the same boatbuilder’s scar.','Venn presses his own thumb into the wax. His lost sister learned the trade at the same bench.']
    ],
    close:'Venn answers with five taps. His sister answers with six. All night the two boats tell each other where the rocks are.'
  },
  n_12:{
    title:'Water by the inch',
    opening:'At the Fourways, a child sells lengths of wet string. “That’s how much well we have left.”',
    trail:[83,556,'A cut survey cord points to two buyers. The hill buys water by depth. The coast buys it by weight.'],
    proofs:[
      [80,551,'A brass plummet still smells of lamp oil. The water readings were taken in a tank.','The well crew lowers a clean line. It comes back wet to the knot.'],
      [82,574,'The courier’s weigh slip names the same barrel on seven different wagons.','The carters refuse to pay twice. They roll the spare barrels back to the Fourways.']
    ],
    close:'The child ties the two lengths together. The new dip line reaches the bottom of the well.'
  },
  n_15:{
    title:'A forest in two voices',
    opening:'A courier carries a song both armies know. Each side swears the other added the verse that orders the village burned.',
    trail:[103,738,'Under the courier’s tongue is a tuning reed. Two different notes sound when you turn it over.'],
    proofs:[
      [105,754,'The raincaller’s score marks the downbeat in ash. Read it from the altar and it calls for fire.','Your scout traces the ash marks onto the map. The fires mark the old wells.'],
      [101,756,'A hollow antler repeats the low notes. Heard from the village, the same tune calls for water.','The scout hums through the antler. The answering note comes from beneath the roots.']
    ],
    close:'The two verses overlap. They are directions to the buried cistern. The scout copies them onto both sides of the map.'
  },
  n_21:{
    title:'The debt of the white flags',
    opening:'Both armies buy white flags from Dabney’s Farmstead. Last week the truce party vanished. Even the birds came back wearing silk.',
    trail:[151,1024,'A strip of silk on the strider’s leg carries a prisoner number. Two different hands have sewn it.'],
    proofs:[
      [147,1040,'The brute’s gauntlet holds a needle and a petition for a prisoner exchange.','The quartermaster reads out the captives’ names. Someone at the back answers every one.'],
      [148,1033,'A spool hides a route for walking the prisoners home across Goshawk Farm.','The quartermaster sets a lantern on each bend of the route. A long file of people follows.']
    ],
    close:'The flags come back to Dabney’s in pieces. The freed prisoners have made shirts from them.',
    together:'Both stitches survived the same crossing. Matched edge to edge, they spell the tailor’s name. Dabney takes the first watch himself.'
  }
};
const note=(c,t,line)=>{
  (t.chapters??=[]).push(line);
  G.log(c,line,'quest');
};
const mark=(zone,key)=>'case:'+zone+':'+key;
const quarry=([i,id])=>G.PLACE[i].m.find(m=>m[0]===id);
const matches=(step,t,m)=>t.at===step[0]&&m.n===quarry(step)[1];
function kill(c,z,m){
  const zone=z.n,s=cases[zone],t=c.trip;
  if(!s||!t||!m||!G.zoneOK(c,z)||G.PLACE[t.at]?.z!==zone)return;
  const lead=mark(zone,'lead');
  if(!c.done[lead]){
    if(!matches(s.trail,t,m))return;
    c.done[lead]=1;
    note(c,t,s.trail[2]);
    return;
  }
  for(const [k,step] of s.proofs.entries()){
    const id=mark(zone,k);
    if(c.done[id]||t.proofs?.[id]||!matches(step,t,m))continue;
    (t.proofs??={})[id]=true;
    G.log(c,step[2]+' Bring it to a friendly inn.','quest');
  }
}
function arrive(c,i,t){
  if(!t?.proofs||!G.PLACE[i]||!G.welcome(c,G.PLACE[i]))return;
  for(const [zone,s] of Object.entries(cases)){
    const ids=s.proofs.map((_,k)=>mark(zone,k));
    const fresh=ids.filter(id=>t.proofs[id]&&!c.done[id]);
    if(!fresh.length)continue;
    for(const id of fresh){
      c.done[id]=1;
      note(c,t,s.proofs[ids.indexOf(id)][3]);
    }
    if(ids.every(id=>c.done[id])){
      if(s.together&&fresh.length===ids.length)c.done[mark(zone,'together')]=1;
      note(c,t,c.done[mark(zone,'together')]?s.together:s.close);
    }
  }
}
function view(c,zone=G.PLACE[c.trip?.at??c.at]?.z){
  const s=cases[zone],z=G.ZONE[zone];
  if(!s||!G.zoneOK(c,z))return null;
  const title=s.title,lead=c.done[mark(zone,'lead')],t=c.trip;
  const warning=G.risky(c,zone)?'Contested ground. Defeat or dropping the haul loses unbanked proof. ':'';
  const quarries=Object.fromEntries([s.trail,...s.proofs].filter(step=>G.road.prey(c,G.PLACE[step[0]]).includes(quarry(step))).map(([i,id])=>[i,id]));
  const target=step=>G.t(quarry(step)[1])+' · Lv '+quarry(step)[3]+' · '+G.t(G.PLACE[step[0]].n);
  if(!lead)return {title,body:s.opening,quarries,detail:warning+'Find and defeat '+target(s.trail)+'.',place:s.trail[0]};
  const held=[],safe=[],open=[];
  for(const [k,step] of s.proofs.entries()){
    const id=mark(zone,k);
    (c.done[id]?safe:t?.proofs?.[id]?held:open).push(step);
  }
  if(safe.length===s.proofs.length)return {title,body:c.done[mark(zone,'together')]?s.together:s.close,detail:safe.map(p=>p[3]).join(' ')};
  const body=held.length?held.map(p=>p[2]).join(' '):safe[0]?.[3]||s.trail[2];
  const next=open.map(target).join(' or ');
  const reminder=s.together&&!safe.length?' Bring both back together to read the hidden stitch.':'';
  const detail=warning+(held.length?'Return to a friendly inn to secure the evidence. ':'')+
    (next?(held.length?'Or press on to ':'Defeat ')+next+'.':'')+reminder;
  return {title,body,detail,quarries,...(open.length&&{place:open[0][0],places:open.map(step=>step[0])})};
}
G.midgame={view,kill,arrive};
}
