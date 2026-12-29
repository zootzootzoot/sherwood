// The stage receives a disposable actor. Previewing never alters a live
// inventory, and removing a helm here cannot unequip it in the world.
{
const G = globalThis.WI, U = G.ui;
const detail = c => ({tauren:'Horns',orc:'Tusks',troll:'Tusks',highorder:'Plumes',windshaper:'Plumes',undead:'Decay'})[c.race]
  || (c.body==='male' && ['human','gnome','dwarf'].includes(c.race) ? 'Beard' : 'Adornment');
U.acts.customize = (v,c) => {
  if (U.tailor || U.fighting) return;
  const creating=v==='new', base=creating?U.creationModel():c;
  const draft=U.tailor={...base,body:base.body||'male',appearance:G.look(base),preview:true,closeup:true,turn:0,
    trip:null,act:null,fly:null,F:null,ph:null,got:null,E:null};
  const palette=G.palette(draft), original=document.getElementById(creating?'intro':'app');
  const panel=document.createElement('div');
  panel.id='tailor';
  panel.setAttribute('role','dialog');
  panel.setAttribute('aria-modal','true');
  panel.setAttribute('aria-label','Customize appearance');
  const row=(key,label,choices=['I','II','III','IV'])=>`
    <div class="trait" role="group" aria-labelledby="trait-${key}">
      <span id="trait-${key}">${label}</span>
      ${choices.map((text,i)=>`<button data-trait="${key}" data-value="${key==='body'?text.toLowerCase():i}"
        ${palette[key]?`style="--dye:${palette[key][i]}" class="swatch" aria-label="${label} ${i+1}"`:''}>${palette[key]?'':text}</button>`).join('')}
    </div>`;
  const plumes=['highorder','windshaper'].includes(draft.race), mane=draft.race==='tauren';
  panel.innerHTML=`
    <div class="turntable">
      <div class="lens">
        <button aria-label="Turn left" data-edit="left">↶</button>
        <button data-edit="zoom">Full body</button>
        <button aria-label="Turn right" data-edit="right">↷</button>
      </div>
    </div>
    <section>
      <header><h2>Appearance</h2><button data-edit="random">Randomize</button></header>
      <div class="traits">
        ${row('body','Body',['Male','Female'])}
        ${row('skin',mane?'Fur':plumes?'Feathers':'Skin')}
        ${row('face','Face')}
        ${row('eye','Eyes')}
        ${row('style',mane?'Mane':plumes?'Crest':'Hairstyle')}
        ${row('hair',mane?'Mane color':plumes?'Crest color':'Hair color')}
        ${row('detail',detail(draft))}
      </div>
      <footer><button data-edit="cancel">Cancel</button><button data-edit="reset">Reset</button><button data-edit="save">${creating?'Apply':'Save changes'}</button></footer>
    </section>`;
  const find=q=>panel.querySelector(q), stage=G.stage, turntable=find('.turntable');
  const frame=()=>{
    const r=find('section').getBoundingClientRect();
    stage?.framing?.(r.left?r.width/innerWidth:0,r.left?0:r.height/innerHeight);
  };
  const update=()=>{
    draft.eq={...base.eq};
    if(draft.closeup) { for(const k of ['he','sh','mh','oh','rg','ba']) delete draft.eq[k]; }
    find('#trait-detail').textContent=detail(draft);
    find('[data-edit=zoom]').textContent=draft.closeup?'Full body':'Close up';
    for(const b of panel.querySelectorAll('[data-trait]')){
      const k=b.dataset.trait;
      b.setAttribute('aria-pressed',String(k==='body'?draft.body:draft.appearance[k])===b.dataset.value);
    }
    stage?.look(draft);
  };
  const close=U.cancelLook=()=>{
    if (U.tailor!==draft) return;
    removeEventListener('resize',frame);
    U.cancelLook=null; U.tailor=null; panel.remove();
    original.inert=false; document.body.classList.remove('tailoring');
    if(creating) U.redrawIntro();
    else { U.stage(); U.paint(1); }
    original.querySelector('.customize')?.focus({preventScroll:true});
  };
  let saving=false;
  panel.onkeydown=e=>{
    if(e.key==='Escape' && !saving) { e.preventDefault(); close(); }
  };
  panel.onclick=async e=>{
    const b=e.target.closest('button');
    if(!b || saving) return;
    const {edit,trait,value}=b.dataset;
    if(trait==='body') draft.body=value;
    else if(trait) draft.appearance[trait]=+value;
    else if(edit==='cancel') return close();
    else if(edit==='reset') Object.assign(draft,{appearance:G.look(base),body:base.body||'male',turn:0});
    else if(edit==='random'){
      const before=draft.appearance;
      draft.appearance=Object.fromEntries(Object.keys(before).map(k=>[k,Math.floor(Math.random()*4)]));
      if(Object.keys(before).every(k=>draft.appearance[k]===before[k])) draft.appearance.style=(before.style+1)%4;
    }
    else if(edit==='zoom') draft.closeup=!draft.closeup;
    else if(edit==='left'||edit==='right') draft.turn+=(edit==='left'?-1:1)*Math.PI/4;
    else if(edit==='save') {
      saving=true;
      b.disabled=true;
      try {
        if(creating) Object.assign(U.mk,{body:draft.body,appearance:G.look(draft)});
        else if(U.c?.id===draft.id) await U.setLook(U.c,draft.body,G.look(draft));
        close();
      } catch(err) { U.toast(err.message); saving=false; b.disabled=false; }
      return;
    }
    update();
  };
  let start=0, angle=0;
  turntable.onpointerdown=e=>{
    if(e.target!==turntable || !e.isPrimary) return;
    turntable.setPointerCapture(e.pointerId); start=e.clientX; angle=draft.turn;
  };
  turntable.onpointermove=e=>{
    if (turntable.hasPointerCapture(e.pointerId)) draft.turn=angle+(e.clientX-start)*Math.PI*2/turntable.clientWidth;
  };
  original.inert=true; document.body.classList.add('tailoring'); document.body.append(panel);
  addEventListener('resize',frame); frame(); stage?.pause(false); update();
  find('[data-edit=zoom]').focus({preventScroll:true});
  if(!stage?.on) U.toast('Enable WebGL to preview your appearance.');
};
}
