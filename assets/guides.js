(() => {
  const byId = id => document.getElementById(id);
  const data = JSON.parse(byId('data')?.textContent || 'null');
  const node = (tag, text) => {
    const el = document.createElement(tag);
    el.textContent = text;
    return el;
  };
  const slots = ['s','S','d','a','A','m','M','P','T','wa2','ra','gu','sd','fi','ne','ba'];
  const armor = ['he','sh','ch','wr','ha','wa','le','fe','tr','of'];
  const supplies = {cloth:1,meat:2,leather:3,herb:5,fish:6,ore:7,bar:8,gem:9,dust:10,stone:14};
  function icon(key) {
    const el = document.createElement('i');
    const weapon = slots.indexOf(key), piece = armor.indexOf(key);
    const sheet = weapon >= 0 ? 'weapons' : piece >= 8 ? 'witch' : piece >= 0 ? 'armor' : 'supplies';
    const index = weapon >= 0 ? weapon : piece >= 0 ? piece : supplies[key] ?? 14;
    el.style.backgroundImage = 'url("art/'+sheet+'.webp")';
    el.style.backgroundPosition = (index%4)*100/3+'% '+Math.floor(index/4)*100/3+'%';
    return el;
  }

  if (byId('trade')) {
    const trade=byId('trade'), recipe=byId('recipe'), batch=byId('batch');
    for (const name of [...new Set(data.map(r=>r.trade))].sort()) trade.add(new Option(name,name));
    function ingredients() {
      const r = data[recipe.value], times = Number(batch.value);
      byId('quantity').value = times;
      byId('skill').textContent = r.trade+' · Skill '+r.skill;
      byId('product').textContent = times*r.yield+' × '+r.name;
      const list = byId('materials');
      list.replaceChildren();
      let copper=0;
      for (const part of r.ingredients) {
        const li=node('li',part.count*times+' × '+part.name);
        li.prepend(icon(part.group));
        list.append(li);
        copper+=part.count*times*part.value;
      }
      const coins=[Math.floor(copper/10000)+'g',Math.floor(copper/100)%100+'s',copper%100+'c'];
      byId('value').textContent='Vendors would pay '+coins.filter(c=>!c.startsWith('0')).join(' ')+' for these ingredients.';
    }
    function recipes() {
      recipe.replaceChildren();
      data.forEach((r,i)=>{
        if(r.trade===trade.value) recipe.add(new Option(r.name,i,false,r.name==='Healing Potion'));
      });
      ingredients();
    }
    trade.onchange=recipes;
    recipe.onchange=batch.oninput=ingredients;
    recipes();
  }

  if (byId('depth')) {
    function risk() {
      const yards=Number(byId('depth').value), first=byId('life').value==='first';
      byId('yards').value=yards.toLocaleString('en-US')+' yd';
      // Location component of G.road.pay, before warmth, supplies, pace and life.
      byId('pay').textContent='+'+(25+75*yards/4500)+'%';
      byId('loss').textContent=first?'Your first life ends':'One piece of gear';
      byId('consequence').textContent=first
        ? 'Your haul and all exposed equipment come off. Each exposed piece has a one-in-three chance to break. The winner takes what survives.'
        : 'The winner takes your haul and can pick one of up to three eligible pieces you were wearing. Your bank stays safe.';
    }
    byId('depth').oninput=byId('life').onchange=risk;
    risk();
  }

  if (byId('instance')) {
    const select=byId('instance'), search=byId('search'), results=byId('results');
    select.add(new Option('All locations',''));
    data.forEach((d,i)=>select.add(new Option(d.level+' · '+d.name,i,false,d.name==="Dead Man's Mine")));
    const params=new URLSearchParams(location.search);
    // Start on a compact list, then search globally unless a location was chosen.
    let scoped=false;
    if (params.has('q')) {
      select.value='';
      search.value=params.get('q');
    }
    const normalize=s=>s.toLowerCase().replace(/[’']/g,'');
    function render() {
      const query=normalize(search.value.trim());
      let count=0;
      results.replaceChildren();
      data.forEach((d,i)=>{
        if(select.value && select.value!==String(i)) return;
        for(const boss of d.bosses) {
          const matches=boss.drops.filter(item=>normalize(boss.name+' '+item.name).includes(query));
          if (!matches.length) continue;
          const row=document.createElement('details');
          row.open=count===0 || (query.length>=3 && count<4);
          const title=node('summary',boss.name);
          title.append(node('small',d.name+' · Level '+d.level+' · '+d.size+' players'));
          const list=document.createElement('ul');
          for(const item of matches) {
            const li=node('li',item.name);
            li.className='quality'+item.quality;
            li.prepend(icon(item.slot));
            if(item.level) li.append(node('small','Lv. '+item.level));
            list.append(li);
          }
          row.append(title,list);
          results.append(row);
          count++;
        }
      });
      byId('count').textContent=count ? count+(count===1?' boss':' bosses')+' · Select a name to inspect drops.' : 'No matches. Try another name or select All locations.';
    }
    select.onchange=()=>{ scoped=Boolean(select.value); render(); };
    search.oninput=()=>{ if(!scoped) select.value=''; render(); };
    render();
    if (params.has('q')) byId('drops').scrollIntoView({behavior:'instant'});
  }
})();
