// Index zero preserves existing heroes. Only compact palette indices cross the wire.
(() => {
  const G=globalThis.WI=globalThis.WI||{};
  const fields=['skin','hair','eye','face','style','detail'];
  G.look=c=>Object.fromEntries(fields.map(k=>{
    const v=c?.appearance?.[k];
    return [k,Number.isInteger(v)&&v>=0&&v<4?v:0];
  }));
  G.randomAppearance=()=>Object.fromEntries(fields.map(k=>[k,Math.floor(Math.random()*4)]));
  const swatches={
    human:['bd7954 895039 553127','512a19 221a22 d3a059 922f19'],
    dwarf:['af6a4c 694131 858294','a34820 462619 d9c9ae 2e2937'],
    gnome:['c8896a 7c4637 51302c','c76a28 b33058 276365 e6dcc1'],
    elf:['627ba7 77518f 506a77','164354 342040 99c4d3 4f285e'],
    undead:['839091 827986 bda77e','354038 251c2c b8b299 652f36'],
    orc:['496d42 858453 903e31','252422 8c3021 46291b c5b9a6'],
    troll:['3d8583 5972a4 477950','ac3422 25203a e09e37 69bfbd'],
    horned:['55352b c6a27a 413738','361d16 1c1921 c89a62 e8d7c5'],
    skyhigh:['99b5cc b8a0cf 72899c','e7eff7 325493 cc9c51 665093'],
    skywild:['996644 a69680 765148','39465a 872f22 254350 d49b44']
  };
  G.palette=c=>{
    const r=Object.hasOwn(swatches,c.race)?c.race:'human',[skin,hair]=swatches[r];
    const colors=s=>s.split(' ').map(x=>'#'+x);
    return {skin:[G.RACES[r].skin,...colors(skin)],hair:colors(hair),
      eye:colors(({undead:'ffb12b',elf:'8effff',orc:'e96829',skyhigh:'54baff',skywild:'ffb547'})[r]||'905124').concat(colors('67badc 62c488 cd89f4'))};
  };
})();
