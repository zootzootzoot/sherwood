// Optional late-region investigations. Keep unbanked evidence on the expedition.
// All locations are existing atlas sites. No additional encounter or loot roll.
{
const G=globalThis.WI;
const regions={
  n_31:{
    level:40,title:'Salt on the axle',
    intro:'“Six wagons went inland. The seventh left a tide mark on my scales.” Mera, weighmaster of Gearsand',
    steps:[
      {sites:[225,227],hint:'Trace the wagon at The Split Pillar or its cargo at Lost Rigging Cove.'},
      {sites:[225,227],hint:'Bring back the other half of the shipping record.'}
    ],
    notes:{
      225:'A wheel rut ends at a buried loading ramp. The invoice charges for a second journey.',
      227:'A wax seal from Gearsand plugs a hole in a fishing boat. The number matches the missing wagon.'
    },
    finish:([first])=>first===225?
      'Mera sends the teamsters down the ramp. They roll the seventh wagon out of a boat shed, axle white with salt.':
      'Mera floats the false invoice in a basin. A second signature rises through the salt. The dock hands get their back pay.'
  },
  n_40:{
    level:53,title:'Leave a light in the window',
    intro:'“My sister lit a lamp in Arrowshire every night. Last winter we buried her. The lamp still burns.” Orren, keeper of the Chapel of Last Light',
    steps:[
      {sites:[281],hint:'Find the lit house in Arrowshire.'},
      {sites:[279,280],hint:'Choose whose trail to follow. Take the ferryman’s road at Corbin’s Crossing or the children’s trail by Darkgrove Lake. Your first find decides the account.'},
      {sites:[282],hint:'Trace the lamp oil to Cinderholme, outside the dungeon.'}
    ],
    notes:{
      281:'The wick is cold. A polished spoon catches a light from across the water.',
      279:'The ferryman’s tally lists passengers by lantern flashes. Every one crossed after his death.',
      280:'Little hands have punched holes in a tin lantern. Its dots mark a path across the ice.',
      282:'A cellar full of empty oil jars. Inside the last one, a roll of names in Orren’s sister’s hand.'
    },
    finish:ids=>ids.includes(279)?
      'Orren reads the roll against the ferryman’s tally. The chapel keeps one candle lit for every family that crossed.':
      'Orren turns the lantern against the chapel wall. The children’s route ends beneath the floorboards. Someone down there knocks back.'
  },
  n_42:{
    level:55,title:'The last name on the mountain',
    intro:'“They carved my name on a stone at Mourner’s Rest. I’d like to know who they brought down in my coat.” Ysa, guide at Eternity’s Peak',
    steps:[
      {sites:[295],hint:'Read the guide stones at Mourner’s Rest.'},
      {sites:[297,296],hint:'Match the two rescue teams’ logs. Start in Banescar or Daggun. Bank each separately or carry both across the pass.'},
      {sites:[297,296],hint:'Recover the second rescue log. The road through the shrine is contested.'},
      {sites:[294],hint:'Return to the Shrine of Ravens with both logs. End the search at a friendly inn.'}
    ],
    notes:{
      295:'The stone bears Ysa’s name. Someone has scratched a second set of initials into the back.',
      297:'The Banescar log records two guides leaving in one coat, tied together at the waist.',
      296:'Daggun’s log records one guide returning. The signature is a child’s handprint.',
      294:'Beneath the shrine, a small coat lined with a map. The missing guide signed it for his daughter.'
    },
    finish:(_,together)=>together?
      'You lay both rescue logs open side by side. The torn margins fit. Ysa traces her father’s map and carves his name beside her own.':
      'Ysa reads the entries you brought back over separate journeys. She remembers the handprint. “I was six.” She gives her father his name back.'
  }
};
const key=id=>'journey:'+id;
const stepAt=(s,ids)=>s.steps[ids.length];
const options=(s,ids)=>stepAt(s,ids)?.sites.filter(i=>!ids.includes(i))||[];
const banked=(c,id)=>c.done[key(id)]||[];
const carried=(t,id)=>t?.evidence?.[id]||[];
const risk='Contested ground. Defeat or dropping your bag loses unbanked evidence. Any friendly inn secures it.';
const name=i=>G.t(G.PLACE[i].n);
function view(c,id=G.PLACE[c.trip?.at??c.at]?.z){
  const s=regions[id];
  if(!s||c.lvl<s.level||!G.zoneOK(c,G.ZONE[id]))return null;
  const saved=banked(c,id),pending=carried(c.trip,id),ids=saved.concat(pending),title=s.title;
  if(saved.length===s.steps.length)return {title,body:s.finish(saved,!!c.done[key(id)+':pair']),detail:'Recorded at the inn · '+saved.map(name).join(' → ')};
  const step=stepAt(s,ids),next=options(s,ids);
  const body=ids.length?s.notes[ids.at(-1)]:s.intro;
  const prompt=step?step.hint+' Win a fight against a local creature at '+next.map(name).join(' or ')+'.':'Bring the evidence to a friendly inn to hear the ending.';
  const detail=[prompt,pending.length?'Carrying evidence from '+pending.map(name).join(' and ')+'.':'',risk].filter(Boolean).join(' ');
  return {title,body,detail,places:next,...(next.length&&{place:next[0]})};
}
function kill(c,z,m){
  const s=regions[z.n],t=c.trip;
  if(!s||!t||c.lvl<s.level||!G.zoneOK(c,z))return;
  const p=G.PLACE[t.at];
  if(!p||p.z!==z.n||p.k!=='wild'||!p.m.some(row=>row[1]===m.n))return;
  const ids=banked(c,z.n).concat(carried(t,z.n));
  if(!options(s,ids).includes(t.at))return;
  ((t.evidence??={})[z.n]??=[]).push(t.at);
  G.log(c,s.notes[t.at]+' Carry this evidence to an inn.','quest');
}
function arrive(c,i,t){
  if(!t?.evidence||!G.welcome(c,G.PLACE[i]))return;
  for(const [id,finds] of Object.entries(t.evidence)){
    const s=regions[id];
    if(!s)continue;
    const ids=banked(c,id).slice(),fresh=[];
    for(const site of finds){
      if(!options(s,ids).includes(site))continue;
      ids.push(site);fresh.push(site);
    }
    if(!fresh.length)continue;
    c.done[key(id)]=ids;
    if(id==='n_42'&&fresh.includes(296)&&fresh.includes(297))c.done[key(id)+':pair']=1;
    const next=stepAt(s,ids);
    const line=next?'Safe at the inn. '+s.notes[fresh.at(-1)]+' '+next.hint:s.finish(ids,!!c.done[key(id)+':pair']);
    (t.chapters??=[]).push(line);
    G.log(c,line,'quest');
  }
  delete t.evidence;
}
G.endgame={view,kill,arrive};
}
