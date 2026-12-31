// One Web Audio graph for the road, the interface and live fights.
// The simulation never waits for audio. Late decodes cannot replay a previous scene.
(() => {
  const levels = {master:100, music:100, ambience:100, effects:100, ui:100};
  const channels = {}, beds = {}, positions = new Map(), buffers = new Map();
  const voices = new Set(), last = new Map(), variant = new Map();
  const musicTitles = {
    boughs:'Under the Elder Boughs I', rediron:'Red Iron Road II',
    silvergate1:'Silvergate Morning I', silvergate2:'Silvergate Morning II',
    city:'City gates', tavern:'By the fire', explore:'The open road', night:'After dark',
    boss:'Trial by steel', battle:'Skirmish', hearth1:'Hearthside I', hearth2:'Hearthside II'
  };
  let ctx, master, filter, decoder, manifest, muted=false, scene='forest', score='explore';
  let duel=false, combatScore='battle', hold=0, hearth=0, lastBeat=-10, duckUntil=0, previewVoice, previewId=0;
  const now=()=>ctx.currentTime;
  function gain(to, value=1){
    const node=ctx.createGain();
    node.gain.value=value;
    node.connect(to);
    return node;
  }
  function playback(hidden=document.hidden){
    if(!ctx||ctx.state==='closed')return;
    if(hidden||muted||!levels.master)ctx.suspend().catch(()=>{});
    else if(ctx.state!=='running')ctx.resume().catch(()=>{});
  }
  function mix(values){
    Object.assign(levels,values);
    if(!ctx)return;
    playback();
    master.gain.setTargetAtTime(muted?0:levels.master/100,now(),.018);
    for(const [name,bus] of Object.entries(channels))bus.gain.setTargetAtTime(levels[name]/100,now(),.025);
    refresh();
  }
  // MP3 decoding can leave a small discontinuity even after crossfading the
  // original loop. Match its endpoints over 2 ms without changing the tempo.
  function joinLoop(buffer){
    const n=Math.min(Math.round(buffer.sampleRate*.002),Math.floor(buffer.length/2));
    for(let channel=0;channel<buffer.numberOfChannels;channel++){
      const x=buffer.getChannelData(channel), end=x.length-1;
      const delta=(x[end]-x[0])/2;
      for(let i=0;i<n;i++){
        const adjustment=delta*(1+Math.cos(Math.PI*i/n))/2;
        x[i]+=adjustment;
        x[end-i]-=adjustment;
      }
    }
  }
  async function load(name){
    if(buffers.has(name))return buffers.get(name);
    const job=(async()=>{
      if(!manifest)manifest=fetch('audio/index.json?v=bd90808d71b1').then(r=>{
        if(!r.ok)throw Error('Sound library unavailable');
        return r.json();
      }).catch(e=>{manifest=null;throw e});
      const hash=(await manifest)[name];
      if(!hash)throw Error('Unknown sound '+name);
      const res=await fetch('audio/'+name+'.mp3?v='+hash);
      if(!res.ok)throw Error('Could not load '+name);
      const data=await res.arrayBuffer();
      // Long stereo tracks use a lower decode rate and only two stay cached.
      const buffer=await (musicTitles[name]?decoder:ctx).decodeAudioData(data);
      if(!name.startsWith('hearth') && (musicTitles[name] || ['forest','inn','wilds'].includes(name)))joinLoop(buffer);
      return buffer;
    })().catch(e=>{
      console.warn('Audio:',e.message);
      setTimeout(()=>{if(buffers.get(name)===job)buffers.delete(name)},15000);
      return null;
    });
    buffers.set(name,job);
    const songs=[...buffers.keys()].filter(n=>musicTitles[n]);
    if(songs.length>2)buffers.delete(songs[0]);
    return job;
  }
  function start(){
    if(muted||!levels.master||document.hidden)return;
    if(ctx)return playback();
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)return;
    ctx=new Audio();
    ctx.resume().catch(()=>{});
    decoder=window.OfflineAudioContext?new OfflineAudioContext(2,1,24000):ctx;
    master=gain(ctx.destination,muted?0:levels.master/100);
    const comp=ctx.createDynamicsCompressor();
    comp.threshold.value=-10;comp.knee.value=8;comp.ratio.value=6;
    comp.attack.value=.004;comp.release.value=.18;comp.connect(master);
    filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=20000;filter.connect(comp);
    for(const n of ['ambience','effects','music','ui'])channels[n]=gain(n==='ui'?comp:filter,levels[n]/100);
    for(const n of ['ambience','music'])beds[n]={out:gain(channels[n]),id:0};
    refresh();
    for(const n of ['tap','bag','close','page','map','gear','coins','slash1','thud1','rustle','horn','step1'])load(n);
  }
  function stop(v,fade=.04){
    if(!v||v.stopping)return;
    v.stopping=true;
    const g=v.gain.gain,t=now();
    if(g.cancelAndHoldAtTime)g.cancelAndHoldAtTime(t);
    else {const value=g.value;g.cancelScheduledValues(t);g.setValueAtTime(value,t)}
    g.linearRampToValueAtTime(0,t+fade);
    v.src.stop(t+fade+.01);
  }
  function source(buffer,to,volume,pan=0,rate=1){
    const src=ctx.createBufferSource(),out=gain(to,volume);
    src.buffer=buffer;src.playbackRate.value=rate;
    if(pan&&ctx.createStereoPanner){
      const p=ctx.createStereoPanner();p.pan.value=pan;
      src.connect(p);p.connect(out);
    }else src.connect(out);
    const v={src,gain:out};
    src.onended=()=>{voices.delete(v);out.disconnect();if(!v.stopping)v.ended?.()};
    return v;
  }
  async function transition(bus,name){
    const b=beds[bus];
    if(b.requested===name)return;
    b.requested=name;
    const id=++b.id,old=b.voice;
    if(name===old?.name&&name)return;
    const buffer=name&&await load(name);
    if(id!==b.id)return;
    if(name&&!buffer){
      setTimeout(()=>{if(id===b.id){b.requested=null;refresh()}},16000);
      return;
    }
    const time=now(),fade=old?(bus==='music' ? .92 : 1.8):.34;
    if(old){
      positions.set(old.name,(time-old.since)%old.src.buffer.duration);
      stop(old,fade);
      b.voice=null;
    }
    if(!buffer)return;
    const v=b.voice=source(buffer,b.out,0);
    const intro=name.startsWith('hearth');
    const offset=intro?0:positions.get(name)||0;
    v.since=time-offset;v.name=name;
    v.src.loop=!intro;
    v.gain.gain.setValueAtTime(0,time);
    v.gain.gain.linearRampToValueAtTime(bus==='music' ? .34 : .5,time+fade);
    if(intro)v.ended=()=>{
      if(b.voice!==v)return;
      b.voice=null;b.requested=null;refresh();
    };
    v.src.start(time,offset);
    if(bus==='music')document.dispatchEvent(new Event('soundtrackchange'));
  }
  function refresh(){
    if(!ctx)return;
    const enabled=!muted&&levels.master>0;
    const fighting=duel||now()<hold;
    const bed=beds.music;
    const next=duel?'boss':fighting?combatScore:score;
    const arriving=next==='tavern'&&bed.requested!=='tavern'&&!bed.requested?.startsWith('hearth');
    let track=next;
    if(enabled&&levels.music&&next==='tavern'){
      if(bed.requested?.startsWith('hearth'))track=bed.requested;
      else if(arriving&&!bed.introduced)track='hearth'+(1+hearth++%2);
    }
    if(next!=='tavern')bed.introduced=false;
    if(track.startsWith('hearth'))bed.introduced=true;
    transition('ambience',enabled&&levels.ambience?scene:null);
    transition('music',enabled&&levels.music?track:null);
    const level=fighting ? .53 : 1;
    if(beds.ambience.level!==level){
      beds.ambience.level=level;beds.ambience.out.gain.setTargetAtTime(level,now(),.35);
    }
  }
  function road(c){
    if(!ctx)return;
    const t=c.trip,instance=c.act?.t==='inst';
    const place=WI.PLACE[t?t.at:c.at];
    const home=!instance&&!c.fly&&(!t||t.phase==='camp'&&place&&WI.isInn(place));
    const hour=WI.stage.hour??new Date().getHours();
    const look=WI.stage.lookOf?.(c)??WI.ZONE[place?.z]?.look;
    const night=hour<6||hour>=20;
    const dark=night||look==='night';
    scene=home?'inn':dark?'wilds':'forest';
    if(home){
      hold=0;
      if(place?.k==='city')score=night?'city':hour<12?'silvergate1':'silvergate2';
      else score=place?.k==='ah'?'city':'tavern';
    }else if(instance){
      // Carry the same phrase through the spaces between pulls.
      score='rediron';
    }else if(dark)score='night';
    else if(!c.fly&&['forest','autumn','jungle','hyjal'].includes(look))score='boughs';
    else score='explore';

    const encounter=instance?c.E:c.F;
    const fight=c.ph?.k==='fight'&&encounter&&!encounter.over;
    if(!home&&fight){
      if(instance)combatScore=c.E.boss?'boss':'rediron';
      else combatScore=c.F.m?.elite?'rediron':'battle';
      hold=now()+4.5;
    }
    refresh();
    const hp=c.F?.hp??c.hp;
    if(fight&&hp>0)heartbeat(hp<(c.F?.s?.hp??WI.cur(c).hp)*.25);
  }
  function duck(seconds,level=.38){
    const t=now(),g=beds.music.out.gain;
    if(t+seconds<=duckUntil&&level)return;
    duckUntil=t+seconds;
    g.cancelScheduledValues(t);g.setTargetAtTime(level,t,.06);g.setTargetAtTime(1,duckUntil,.35);
  }
  // file, gain, minimum interval in seconds. Similar hits rotate without immediate repeats.
  const blades=['slash1','slash2','slash3'],heavy=['thud1','thud2'],feet=['step1','step2','step3','step4'];
  const cues={
    slash:[blades,.72,.09],thud:[heavy,.77,.17],flesh:[heavy,.42,.2],kick:['guard',.62,.2],
    guard:['guard',.76,.19],parry:['parry',.67,.18],whoosh:['whoosh',.4,.13],sweep:['sweep',.54,.42],
    step:[feet,.15,.2],step2:[feet,.11,.32],bow1:['bow',.46,.5],roar:['roar',.39,1.8],
    rustle:['rustle',.75,.32],ambush:['rustle',.73,.7],warnBlock:['horn',.62,1.4],
    warnDodge:['horn',.62,1.4],heart:['heart',.33,1.15],finish:[heavy,.83,.5],
    bomb:['fire',.53,1.2],groundslam:['fire',.42,2],zap:['zap',.53,.34],chill:['ice',.5,.66],
    cast:['cast',.4,.85],holy:['cast',.36,1.1],potion:['potion',.51,.6],snuff:['whoosh',.31,.16],
    dread:['roar',.34,1.6],sheep:['potion',.4,1],roots:['wood',.55,.5],disappearx:['whoosh',.42,.4],
    warmedallion:['glint',.47,.8],unravelenemy:['ice',.3,.75],ready:['tap',.15,.55],flow:['glint',.28,1],
    mine:['mine',.42,.75],wood:['wood',.39,.8],splash:['splash',.5,1.3],herbs:['rustle',.22,1],
    glint:['glint',.4,1.2],coins:['coins',.55,.45],loot:['loot',.63,.65],win:['win',.43,3],lose:['lose',.52,3]
  };
  const menus={bag:.54,map:.58,page:.39,gear:.48,coins:.56,tap:.3,close:.35,equip:.34};
  async function play(cue,arg,ui=false){
    if(!ctx||muted||document.hidden||!levels.master)return;
    const bus=ui?'ui':'effects';
    if(!levels[bus])return;
    if(cue==='bell'){
      for(const [freq,volume] of [[824,.11],[1660,.04],[2390,.025],[3510,.014]]){
        const osc=ctx.createOscillator(),g=gain(channels.effects,volume);
        osc.frequency.value=freq;osc.connect(g);g.gain.exponentialRampToValueAtTime(.0001,now()+1.6);
        osc.start();osc.stop(now()+1.7);
      }
      return;
    }
    const data=ui?[cue,menus[cue],.072]:cues[cue];
    if(!data||!data[1])return;
    const [files,volume,interval]=data;
    const t=now(),key=ui?'menu':cue==='rustle'||cue==='ambush'?'warning':files;
    if(t-(last.get(key)??-20)<interval)return;
    last.set(key,t);
    let file=files;
    if(Array.isArray(files)){
      const next=(variant.get(files)??-1)+1;
      variant.set(files,next);file=files[next%files.length];
    }
    const buffer=await load(file);
    if(!buffer||muted||document.hidden||now()-t>(ui ? .45 : .65)||last.get(key)!==t)return;
    const pan=cue==='rustle'?Math.sign(arg||0)*.83:0;
    const rate=Array.isArray(files)||ui&&cue!=='equip'?1+(Math.random()-.5)*.11:1;
    if(ui)for(const v of voices)if(v.ui)stop(v);
    if(voices.size>=14)stop(voices.values().next().value);
    const v=source(buffer,channels[bus],volume,pan,rate);
    v.ui=ui;voices.add(v);
    if(['win','lose','equip','warnBlock','warnDodge'].includes(cue))duck(buffer.duration*.8);
    v.src.start(now()+(cue==='groundslam'?Math.max(0,arg||0):0));
  }
  function heartbeat(low){if(low&&now()-lastBeat>1.36){lastBeat=now();play('heart')}}
  async function preview(bus){
    if(!ctx||muted)return;
    const id=++previewId;
    stop(previewVoice);
    const name={effects:'slash1',ui:'bag',ambience:'wilds',music:'battle'}[bus];
    const buffer=await load(name);
    if(!buffer||muted||document.hidden||id!==previewId)return;
    const v=previewVoice=source(buffer,channels[bus],.56);
    const span=Math.min(buffer.duration,2.7),t=now();
    if(bus==='music')duck(span,0);
    if(bus==='ambience')duck(span);
    v.gain.gain.setValueAtTime(.56,t+span*.78);
    v.gain.gain.linearRampToValueAtTime(0,t+span);
    v.src.start(t,bus==='ambience'?4.4:0,span);
  }
  window.Sound={
    start,mix,play,road,preview,ui:name=>play(name,null,true),
    state:()=>ctx?.state||'idle',on:()=>!!ctx,muted:()=>muted,
    title:()=>musicTitles[beds.music?.voice?.name]||'',
    mute(value){muted=value;if(value){previewId++;stop(previewVoice);for(const v of voices)stop(v)}mix({})},
    sleep:playback,
    muffle(on){if(ctx)filter.frequency.setTargetAtTime(on?520:20000,now(),on ? .035 : .2)},
    heat(value){duel=value>0;refresh()},
    tick(dt,low){if(ctx)heartbeat(low)}
  };
})();
