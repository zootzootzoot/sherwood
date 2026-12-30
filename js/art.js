// Original vector art: zone scenes, characters, monsters and item icons.
{
const G = globalThis.WI;
let uid = 0;
const LOOK = { // sky top, sky low, far, mid, ground, ground dark, feature
  forest:['#7fc1de','#f7e6b0','#8fb7a0','#4f8a54','#6d9a3f','#3f6a2c','tree'], snow:['#8fb4d8','#f3eef2','#b9cbe0','#8fa9c6','#e9f0f6','#b4c6d8','pine'],
  night:['#2b2a63','#a86ea0','#4a3f7d','#33305f','#3e6a5e','#24433f','bigtree'], sky:['#4aa0dc','#ffe9c4','#b9d9ea','#e8c9a0','#a8c76a','#6f9145','isle'],
  desert:['#e98f4e','#ffdf9c','#c9683c','#a84a2c','#d98d4a','#9c5529','mesa'], plains:['#6fb4d6','#ffe6a4','#a9b574','#c49a45','#d6b04f','#94702c','hut'],
  gloom:['#3f4a4d','#a9b58a','#59665a','#3d473d','#59634a','#333b2d','dead'], swamp:['#4c6f6a','#cfd49a','#5f8374','#3d5e4e','#56704a','#2f4631','dead'],
  jungle:['#4fa6a8','#fbe7a0','#5a9c74','#2f7450','#4d8a3a','#2a5527','palm'], fire:['#3a1420','#f07a33','#5c2020','#3a1618','#6e2f24','#321313','spire'],
  autumn:['#c78a5c','#ffe3ae','#c0703e','#a64a2a','#b0713a','#6e3f20','tree'], hyjal:['#1e2a5e','#f2a35e','#4b4a86','#2e3a62','#4d7550','#263f34','bigtree'],
  stone:['#2b2f3a','#6f7486','#4a5061','#363b49','#5b6070','#343845','pillar'], water:['#123f58','#4fa9ad','#1f6478','#17495d','#3f7f84','#1b4b55','pillar'],
  arcane:['#3a2364','#d58be0','#6a4aa0','#4a3280','#7a68a8','#443264','spire'], scarlet:['#4a1820','#e8b07a','#7a2a30','#571c24','#8a5a48','#4a2a26','pillar'],
};
const FEAT = {
  tree:(x,h,c,d) => `<path d="M${x-5} 250l3-${h*.55}h7l3 ${h*.55}z" fill="#5a3b25"/><ellipse cx="${x}" cy="${250-h*.75}" rx="${h*.36}" ry="${h*.34}" fill="${d}"/><ellipse cx="${x-h*.08}" cy="${250-h*.82}" rx="${h*.27}" ry="${h*.24}" fill="${c}"/>`,
  pine:(x,h,c,d) => `<path d="M${x-3} 250v-${h*.3}h6v${h*.3}z" fill="#4a3527"/><path d="M${x-h*.25} ${250-h*.2}L${x} ${250-h*.62}l${h*.25} ${h*.42}zM${x-h*.2} ${250-h*.48}L${x} ${250-h}l${h*.2} ${h*.52}z" fill="#3b6470"/><path d="M${x} ${250-h}l-${h*.11} ${h*.28} ${h*.13}-${h*.05} ${h*.09} ${h*.07}z" fill="#f4f8fb"/>`,
  bigtree:(x,h,c,d) => `<path d="M${x-13} 252q10-${h*.5} 4-${h*1.1}h20q-6 ${h*.6} 6 ${h*1.1}z" fill="#3b2f4a"/><path d="M${x-13} 252q10-${h*.5} 4-${h*1.1}h8q-6 ${h*.6}-3 ${h*1.1}z" fill="#564569"/><ellipse cx="${x}" cy="${250-h*1.05}" rx="${h*.62}" ry="${h*.3}" fill="${d}"/><ellipse cx="${x-h*.15}" cy="${250-h*1.13}" rx="${h*.42}" ry="${h*.2}" fill="${c}"/>`,
  mesa:(x,h,c,d) => `<path d="M${x-h*.6} 252l${h*.14}-${h*.8} ${h*.8}-${h*.06} ${h*.2} ${h*.86}z" fill="${d}"/><path d="M${x-h*.6} 252l${h*.14}-${h*.8} ${h*.28}-${h*.02}-${h*.1} ${h*.82}z" fill="${c}"/>`,
  hut:(x,h,c,d) => `<path d="M${x-h*.36} 252L${x-2} ${250-h*.8}l5-${h*.12} 4 ${h*.12} ${h*.34} ${h*.8}z" fill="#8a5a34"/><path d="M${x-h*.36} 252L${x-2} ${250-h*.8}l4 0-${h*.1} ${h*.8}z" fill="#c08a52"/><path d="M${x-6} 252q6-${h*.4} 14 0z" fill="#3a2417"/>`,
  dead:(x,h,c,d) => `<path d="M${x-6} 252q6-${h*.4} 1-${h*.7}l-${h*.2}-${h*.2} ${h*.24} ${h*.12} 2-${h*.3} 5 ${h*.36} ${h*.24}-${h*.18}-${h*.2} ${h*.3}q-3 ${h*.3} 5 ${h*.6}z" fill="#2c2a28"/>`,
  palm:(x,h,c,d) => `<path d="M${x-5} 252q12-${h*.5} 2-${h*.86}h6q9 ${h*.4}-1 ${h*.86}z" fill="#6b4a2b"/><g fill="${d}"><path d="M${x} ${250-h*.86}q-${h*.3}-${h*.22}-${h*.5} ${h*.12} ${h*.26}-${h*.12} ${h*.5}-${h*.08}z"/><path d="M${x} ${250-h*.86}q${h*.3}-${h*.22} ${h*.5} ${h*.12}-${h*.26}-${h*.12}-${h*.5}-${h*.08}z"/></g><g fill="${c}"><path d="M${x} ${250-h*.86}q-${h*.14}-${h*.34}-${h*.42}-${h*.2} ${h*.26} 0 ${h*.42} ${h*.24}z"/><path d="M${x} ${250-h*.86}q${h*.14}-${h*.34} ${h*.42}-${h*.2}-${h*.26} 0-${h*.42} ${h*.24}z"/></g>`,
  spire:(x,h,c,d) => `<path d="M${x-h*.22} 252l${h*.1}-${h*.6} ${h*.1}-${h*.4} ${h*.12} ${h*.5} ${h*.12} ${h*.5}z" fill="${d}"/><path d="M${x-h*.22} 252l${h*.1}-${h*.6} ${h*.1}-${h*.4}-${h*.03} ${h}z" fill="${c}"/>`,
  pillar:(x,h,c,d) => `<path d="M${x-14} 252v-${h}h30v${h}z" fill="${d}"/><path d="M${x-14} 252v-${h}h11v${h}z" fill="${c}"/><path d="M${x-20} ${252-h}h42v-9h-42zM${x-20} 252h42v-8h-42z" fill="${c}"/>`,
  isle:(x,h,c,d) => `<g transform="translate(0 ${-h*.7})"><path d="M${x-h*.5} 200h${h}q-${h*.2} ${h*.3}-${h*.45} ${h*.55}-${h*.35}-${h*.25}-${h*.55}-${h*.55}z" fill="#8d6a4c"/><ellipse cx="${x}" cy="200" rx="${h*.5}" ry="9" fill="${c}"/></g>`,
};
G.scene = look => {
  const [a, b, far, mid, g, gd, feat] = LOOK[look] || LOOK.forest, id = 's' + (++uid), inside = /stone|water|arcane|scarlet/.test(look), dark = /night|hyjal|gloom|fire|stone|water|arcane|scarlet/.test(look);
  const f = FEAT[feat], xs = feat === 'isle' ? [[120,90],[330,60],[610,110]] : inside ? [[70,170],[250,150],[540,150],[730,170]] : [[40,120],[118,84],[262,74],[470,66],[560,92],[690,118],[770,88]];
  return `<svg class="bg" viewBox="0 0 800 360" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${g}"/><stop offset="1" stop-color="${gd}"/></linearGradient></defs>
<rect width="800" height="360" fill="url(#${id})"/>${inside ? '' : dark ? `<circle cx="600" cy="70" r="27" fill="#f7efd2"/><circle cx="610" cy="64" r="24" fill="${a}"/>${[[90,40],[180,80],[300,34],[420,70],[520,28],[700,110],[760,50]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.7" fill="#fff"/>`).join('')}` : `<circle cx="610" cy="84" r="34" fill="#fff6d0"/>`}
<path d="M0 215l90-70 70 40 100-90 90 80 80-44 110 70 90-86 100 70 70-40v175H0z" fill="${far}"/><path d="M0 238q100-50 200-16t200-8 210 4 190-10v120H0z" fill="${mid}"/>
${xs.map(([x, h]) => f(x, h, mid === far ? far : far, gd)).join('')}<path d="M0 246q200-14 400-4t400-4v122H0z" fill="url(#${id}g)"/><path d="M0 300q160-14 330 2t470-8v66H0z" fill="${gd}" opacity=".5"/>
${inside ? '' : [[60,280],[210,318],[380,336],[500,282],[640,330],[745,290]].map(([x, y]) => `<path d="M${x} ${y}l-4-13 5 8 2-14 4 13 6-9-4 15z" fill="${far}" opacity=".8"/>`).join('')}</svg>`;
};

// ---------- people ----------
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; };
const weapon = (t, x, y) => ({ // drawn pointing up from the hand
  dagger:`<path d="M${x-2} ${y}l2-26 5 5-2 21z" fill="#dfe6ea"/><path d="M${x-6} ${y}h14v4h-14z" fill="#8a6a2c"/>`, sword:`<path d="M${x-3} ${y}V${y-46}l4-8 4 8v46z" fill="#dfe6ea"/><path d="M${x+1} ${y}V${y-54}l4 8v46z" fill="#a9b6bf"/><path d="M${x-9} ${y}h20v5h-20z" fill="#b98a2e"/>`,
  sword2:`<path d="M${x-4} ${y}V${y-70}l5-10 6 10v70z" fill="#e4eaee"/><path d="M${x+1} ${y}V${y-80}l6 10v70z" fill="#a4b2bc"/><path d="M${x-13} ${y}h28v6h-28z" fill="#b98a2e"/>`, axe:`<path d="M${x-2} ${y+14}V${y-42}h5v56z" fill="#6a4526"/><path d="M${x+2} ${y-44}q22-2 20 18-10-8-20-4z" fill="#cbd5db"/>`,
  axe2:`<path d="M${x-2} ${y+18}V${y-66}h5v84z" fill="#6a4526"/><path d="M${x+2} ${y-68}q28-2 25 25-12-11-25-6z" fill="#d6dee3"/><path d="M${x-1} ${y-68}q-28-2-25 25 12-11 25-6z" fill="#9fadb7"/>`, mace:`<path d="M${x-2} ${y+12}V${y-34}h5v46z" fill="#6a4526"/><path d="M${x-9} ${y-50}h19v18h-19z" fill="#aeb9c1"/><path d="M${x-9} ${y-50}h8v18h-8z" fill="#dbe3e8"/>`,
  mace2:`<path d="M${x-2} ${y+18}V${y-58}h5v76z" fill="#6a4526"/><path d="M${x-15} ${y-78}h32v24h-32z" fill="#98a5ae"/><path d="M${x-15} ${y-78}h13v24h-13z" fill="#d3dce1"/>`, staff:`<path d="M${x-2} ${y+30}V${y-62}h5v92z" fill="#7a5230"/><circle cx="${x}" cy="${y-68}" r="9" fill="#7fd0e8"/><circle cx="${x-3}" cy="${y-71}" r="3" fill="#fff"/>`,
  polearm:`<path d="M${x-2} ${y+30}V${y-62}h4v92z" fill="#7a5230"/><path d="M${x-6} ${y-60}l6-26 7 26z" fill="#dbe3e8"/>`, bow:`<path d="M${x+2} ${y-34}q24 34 0 68" fill="none" stroke="#7a4f28" stroke-width="5"/><path d="M${x+2} ${y-34}v68" stroke="#eee" stroke-width="1.2"/>`, gun:`<path d="M${x-8} ${y+6}l44-8v-6l-50 6z" fill="#8d979e"/><path d="M${x-14} ${y+2}l12-4 4 6-12 10z" fill="#6a4526"/>`,
}[t] || '');
G.hero = (race, cls, wt, o = {}) => { // 130 x 170 box, feet at y 164, facing right
  const R = G.RACES[race], C = G.CLASSES[cls], sk = R.skin, sd = shade(sk, .74), c = C.col, cd = shade(c, .62), cl = shade(c, 1.22);
  const H = {dwarf:.8,gnome:.66,horned:1.14,elf:1.08,troll:1.08,orc:1.02}[race] || 1, W = {dwarf:1.2,orc:1.22,horned:1.3,gnome:.95,undead:.9}[race] || 1, robe = o.eq ? o.eq.ch && G.item(o.eq.ch)?.arm==='c' : C.armor === 'cloth', sh = o.shield;
  const hair = {human:'#6b4326',dwarf:'#b5562a',elf:'#2f7f8a',gnome:'#e07fa8',skyhigh:'#f3efe4',orc:'#20180f',undead:'#4a3a56',horned:'#3d291b',troll:'#d6452c',skywild:'#8a5a30'}[race];
  const head = race === 'horned' ? `<path d="M52 30q-18-4-16-20 6 10 18 10M86 30q18-4 16-20-6 10-18 10" fill="#efe4c8"/><path d="M52 22h34l2 22-8 14H60l-9-14z" fill="${sk}"/><path d="M62 44h20v14H64z" fill="${sd}"/><circle cx="72" cy="35" r="2.6" fill="#1b1008"/><path d="M52 22q17-14 34 0l-3 6H56z" fill="${hair}"/>`
    : `<path d="M53 24q0-16 17-16t17 16v14q0 14-14 15h-6q-14-2-14-15z" fill="${sk}"/><path d="M53 24q0-16 17-16l-5 45q-12-3-12-15z" fill="${sd}" opacity=".55"/>${race === 'elf' || race === 'skyhigh' || race === 'skywild' ? `<path d="M56 30L30 16l24 20z" fill="${sk}"/>` : race === 'troll' || race === 'orc' ? `<path d="M56 30l-15-6 13 13z" fill="${sk}"/>` : `<ellipse cx="55" cy="32" rx="3.5" ry="5" fill="${sk}"/>`}<path d="M50 28q-2-24 21-23 17 0 18 15-12-6-22-3-10 3-11 15z" fill="${hair}"/>${race === 'troll' ? `<path d="M62 8q6-18 20-16-4 8 2 14z" fill="${hair}"/><path d="M80 46q14 2 14-12-6 7-14 5z" fill="#f4ecd2"/>` : race === 'orc' ? `<path d="M76 47l2-9 3 9zM84 46l1-8 3 7z" fill="#f4ecd2"/>` : ''}${race === 'dwarf' ? `<path d="M54 36q4 6 18 6 12 0 15-5 3 34-16 34-18 0-17-35z" fill="${hair}"/>` : ''}<circle cx="80" cy="30" r="2.6" fill="${race === 'undead' ? '#f5e24a' : race === 'elf' ? '#e9f7ff' : '#1b1008'}"/>`;
  // Generic opponents keep their class icon. The player's 2D portrait
  // receives real slots even when the equipment object is empty.
  const eq=o.eq, shirt=!eq||eq.ch, sp=eq?eq.sh:C.armor==='plate'||C.armor==='mail';
  const cape=eq?eq.ba:['hunter','rogue','shaman'].includes(cls);
  const belt=!eq||eq.wa?'<path d="M50 104h42v9H50z" fill="#4b3625"/><path d="M67 103h9v11h-9z" fill="#e3b94a"/>':'';
  const feet=!eq||eq.fe?'<path d="M48 148h21v16H45zM76 148h20l5 16H76z" fill="#4b3625"/>':
    `<path d="M50 157h18l4 7H50zM77 157h18l6 7H77z" fill="${sk}"/>`;
  const torso=shirt?`<path d="M48 58h46l-3 54H51z" fill="${c}"/><path d="M48 58h15l-2 54H51z" fill="${cd}"/><path d="M70 60h18l-3 26H71z" fill="${cl}" opacity=".5"/>`:
    `<path d="M48 58h46l-6 50H54z" fill="${sk}"/>${o.body==='female'?'<path d="M49 71h44l-2 17H51z" fill="#49343a"/>':''}`;
  const body=(robe ? `<path d="M50 58h42l6 46 8 58H38l8-58z" fill="${c}"/><path d="M50 58h16l-6 104H38l8-58z" fill="${cd}"/><path d="M66 58h10l4 104H64z" fill="${cl}" opacity=".45"/>`:
    `<path d="M54 108h15l-1 52H50zM74 108h16l5 52H77z" fill="${!eq||eq.le?cd:sk}"/>${feet}<path d="M52 104h38l2 20H51z" fill="${!eq||eq.le?cd:'#49343a'}"/>${torso}`)+belt;
  return `<g transform="translate(${70 - 70 * W * H} ${164 - 164 * H}) scale(${W * H} ${H})"><path d="M44 62q-10 20-6 44l10 2 6-40z" fill="${shirt?cd:sd}"/>${sh ? '' : o.oh ? weapon(o.oh, 40, 104) : ''}${cape ? `<path d="M48 60l-14 84 24-12z" fill="${shade(c, .45)}"/>` : ''}${body}${head}<g class="arm"><path d="M84 62q16 14 18 42l-10 4q-6-22-18-34z" fill="${shirt?c:sk}"/>${eq?.wr?'<path d="M89 93l11-4 3 12-12 4z" fill="#4b3625"/>':''}<circle cx="98" cy="107" r="7" fill="${eq?.ha?cd:sk}"/>${weapon(wt, 99, 104)}</g>${sp ? `<path d="M40 70q0-18 20-16l2 18zM80 72l4-19q18 0 18 17z" fill="${cl}"/><path d="M40 70q0-18 20-16l-10 17z" fill="${c}"/>` : ''}${sh ? `<path d="M84 84h28v26q-3 16-14 22-11-6-14-22z" fill="#b98a2e"/><path d="M88 88h20v20q-2 12-10 17-8-5-10-17z" fill="${cd}"/>` : ''}</g>`;
};

// ---------- monsters: 200 x 170 box, feet at y 164, facing left ----------
const quad = (c, o = {}) => { const d = shade(c, .68), l = shade(c, 1.25); return `<path d="M154 74q30-${o.tail || 8} 26 ${o.tailup ? -34 : 20} 2 30-24 38z" fill="${d}"/><path d="M66 118h15l-3 46H64zM130 116h17l3 48h-14z" fill="${d}"/><path d="M46 76q30-22 68-16 46 2 50 34 0 26-20 32H74q-26-4-28-50z" fill="${c}"/><path d="M52 104q50 20 108-2-6 22-22 24H76q-18-2-24-22z" fill="${d}"/><path d="M58 74q50-24 96 6-46-10-90 6z" fill="${l}" opacity=".6"/><path d="M82 118h16l2 46H86zM144 114h15l6 50h-14z" fill="${c}"/><path d="M${o.snout || 14} 86l20-24 26-8 14 22-10 30-26 2z" fill="${c}"/><path d="M${o.snout || 14} 86l24 8 22 12-24 2z" fill="${d}"/><path d="M40 58l${o.ear || '4-18 12 14'}z" fill="${d}"/><circle cx="42" cy="74" r="3.4" fill="#ffd84a"/><circle cx="41" cy="74" r="1.5" fill="#180d05"/>${o.x || ''}`; };
const biped = (c, cloth, o = {}) => { const d = shade(c, .68), k = shade(cloth, .65); return `<path d="M78 118h20l-2 46H72zM106 118h20l8 46h-24z" fill="${k}"/><path d="M62 66q38-20 76 0l-8 60H70z" fill="${cloth}"/><path d="M110 58q22 2 28 8l-8 60h-22z" fill="${k}"/><path d="M130 66q22 18 18 52l-13 1q-2-26-18-38z" fill="${d}"/><path d="${o.head || 'M80 34q0-20 20-20t20 20v10q-2 18-22 18-18-2-18-18z'}" fill="${c}"/>${o.face || `<circle cx="90" cy="36" r="3" fill="#ffd84a"/><circle cx="89" cy="36" r="1.3" fill="#1a0c05"/>`}${o.x || ''}<g class="arm"><path d="M72 66q-22 12-28 44l12 5q8-22 26-34z" fill="${c}"/>${weapon(o.w || 'axe', 48, 112)}</g>`; };
const MON = {
  kobold:c=>`<g transform="translate(20 33) scale(.8)">${MON.gnoll(c)}<ellipse cx="97" cy="15" rx="31" ry="12" fill="#79481e"/><circle cx="83" cy="14" r="8" fill="#ffe082"/></g>`,
  trogg:c=>MON.ogre(c), rat:c=>`<g transform="translate(47 72) scale(.56)">${quad(c,{ear:'2-14 19 4',tailup:1})}</g>`,
  bat:c=>MON.bird(c), zombie:c=>biped(c,'#483436',{face:'<path d="M78 36h12m8 0h10" stroke="#c7ff65" stroke-width="5"/>'}),
  imp:c=>`<g transform="translate(26 40) scale(.75)">${MON.demon(c)}</g>`, felhound:c=>MON.wolf(c),
  scorpid:c=>MON.spider(c)+'<path d="M141 102Q193 38 118 18Q98 14 99 43" fill="none" stroke="#7e3a19" stroke-width="13"/>',
  wolf:c => quad(c, {}), cat:c => quad(c, {snout:24, ear:'2-12 12 8', tailup:1}), bear:c => quad(c, {snout:22, ear:'2-10 12 2'}), boar:c => quad(c, {snout:10, tail:0, x:'<path d="M26 90q-10-2-10-16 6 8 16 8z" fill="#f4ecd2"/>'}),
  spider:c => { const d = shade(c, .6); return `<g fill="none" stroke="${d}" stroke-width="7">${[[60,40],[40,70],[150,40],[176,70]].map(([x, y]) => `<path d="M100 116L${x} ${y}L${x + (x < 100 ? -22 : 22)} 162"/>`).join('')}</g><ellipse cx="128" cy="104" rx="46" ry="36" fill="${c}"/><ellipse cx="118" cy="92" rx="26" ry="16" fill="${shade(c, 1.3)}" opacity=".6"/><ellipse cx="72" cy="122" rx="24" ry="19" fill="${d}"/><circle cx="58" cy="118" r="4" fill="#ff5a3a"/><circle cx="68" cy="112" r="3" fill="#ff5a3a"/><path d="M52 132l-6 14 12-8z" fill="#f4ecd2"/>`; },
  bird:c => { const d = shade(c, .65); return `<path d="M104 80q30-66 84-58-26 18-22 44-20 26-54 34z" fill="${d}"/><path d="M92 126l-4 30M112 126l4 30" stroke="#d9a13a" stroke-width="5"/><ellipse cx="102" cy="100" rx="42" ry="30" fill="${c}"/><path d="M92 86q-6-60 40-72-8 24 2 44-10 24-34 34z" fill="${shade(c, 1.2)}"/><circle cx="60" cy="76" r="18" fill="${c}"/><path d="M46 74l-22 12 24 4z" fill="#e8b440"/><circle cx="56" cy="72" r="3" fill="#1a0c05"/>`; },
  raptor:c => { const d = shade(c, .65); return `<path d="M108 98q40-6 84 20-44-4-80 14z" fill="${d}"/><path d="M92 116l-8 26 6 22h-16l-4-22 6-30zM114 114l8 28-4 22h16l2-24-6-34z" fill="${d}"/><path d="M70 84q30-20 60 6 6 22-14 34H84q-18-12-14-40z" fill="${c}"/><path d="M76 96q-14-20-10-44l16-6q2 26 18 40z" fill="${c}"/><path d="M20 56q24-26 58-18l6 22-30 8-20-2z" fill="${c}"/><path d="M20 56l34 6-2 8-22-4z" fill="#f4ecd2"/><path d="M58 38l14-14 4 18z" fill="#d6452c"/><circle cx="54" cy="46" r="3.5" fill="#ffd84a"/>`; },
  turtle:c => `<path d="M60 130h22v34H58zM126 130h22v34h-20z" fill="#6f8a4a"/><path d="M44 134q8-66 62-66t62 66z" fill="${c}"/><path d="M60 122q12-42 46-42" fill="none" stroke="${shade(c, 1.4)}" stroke-width="7"/><path d="M14 112q10-22 36-14l6 28-30 6z" fill="#7e9a55"/><circle cx="30" cy="110" r="3" fill="#1a0c05"/>`,
  finfolk:c => biped(c, shade(c, .8), {head:'M62 40q0-30 38-30t38 32q-4 32-40 32-34-4-36-34z', face:`<circle cx="78" cy="30" r="9" fill="#ffe45a"/><circle cx="75" cy="30" r="4" fill="#111"/><path d="M66 52q24 14 56 0l-4 10q-24 10-48 0z" fill="#5a1320"/><path d="M72 54l4 8 4-6 5 8 4-6 5 7 5-8z" fill="#fff"/>`, x:`<path d="M112 14l30-14-8 30z" fill="#e2683a"/>`, w:'polearm'}),
  ogre:c => `<g transform="translate(-14 -14) scale(1.1)">${biped(c, '#7a4a2a', {head:'M76 34q2-18 24-18t24 20q0 24-24 26-24-2-24-28z', face:`<circle cx="88" cy="36" r="3" fill="#fff"/><path d="M82 50l4-9 4 9zM98 51l4-9 4 9z" fill="#f4ecd2"/>`, w:'mace2'})}</g>`,
  gnoll:c => biped(c, '#6a5230', {head:'M56 44l18-22 20-10 24 12 2 24-22 14-24-6z', face:`<path d="M96 14l-2-18 14 14zM112 18l8-16 4 20z" fill="${shade(c, .6)}"/><circle cx="84" cy="30" r="3" fill="#ffd84a"/>`, w:'axe'}),
  quil:c => biped(c, '#7a3d28', {head:'M60 42q6-26 36-26t28 24-24 24-38-4z', face:`<path d="M62 48q-12-2-12-16 8 10 16 9z" fill="#f4ecd2"/><circle cx="82" cy="32" r="3" fill="#ffd84a"/><path d="M112 20l22-20-8 28 24-10-18 24z" fill="#4a3324"/>`, w:'polearm'}),
  centaur:c => `<g transform="translate(18 0)">${quad('#7a4a2c', {})}</g><path d="M14 40h66v66H20z" fill="none"/><g transform="translate(-34 -34)">${biped(c, '#8a5a34', {w:'polearm'}).replace(/<path d="M78 118.*?\/>/, '')}</g>`,
  human:(c, cl) => biped('#dba985', cl || '#7a3030', {w:'sword', face:`<path d="M78 30q2-20 22-20t22 18l-6-4H84z" fill="#3b2415"/><path d="M80 42h34v14q-16 12-32 0z" fill="${shade(cl || '#7a3030', .8)}"/><circle cx="90" cy="34" r="2.6" fill="#1a0c05"/>`}),
  troll:c => biped(c, '#a86a2c', {w:'polearm', face:`<path d="M92 14q-2-24 22-30-2 16 8 26z" fill="#e06a2c"/><path d="M84 50q-16 2-16-14 8 9 18 6z" fill="#f4ecd2"/><circle cx="90" cy="34" r="3" fill="#ffd84a"/>`}),
  skel:() => `<path d="M82 116l-6 48M112 116l8 48" stroke="#d9d2b4" stroke-width="9"/><path d="M98 62v52" stroke="#e8e2c8" stroke-width="8"/><path d="M72 72h52M74 86h48M80 100h36" stroke="#e8e2c8" stroke-width="7"/><path d="M76 34q0-24 24-24t22 26q-2 12-8 14v12H86V50q-10-4-10-16z" fill="#efe9d0"/><circle cx="88" cy="34" r="6" fill="#1c1622"/><circle cx="106" cy="34" r="6" fill="#1c1622"/><circle cx="88" cy="34" r="2.4" fill="#6ff0c8"/><circle cx="106" cy="34" r="2.4" fill="#6ff0c8"/><path d="M124 72l16 40" stroke="#d9d2b4" stroke-width="8"/><g class="arm"><path d="M72 72L50 110" stroke="#e8e2c8" stroke-width="8"/>${weapon('sword', 48, 110)}</g>`,
  ghost:() => `<path d="M60 150q-6-120 42-126 46 6 40 126l-14-12-12 20-14-16-14 18-12-18z" fill="#9fd9d2" opacity=".85"/><path d="M74 60q-30 14-40 44 20-4 34-18zM128 60q30 14 38 40-22 0-36-14z" fill="#c9f2ea" opacity=".8"/><circle cx="90" cy="56" r="6" fill="#123"/><circle cx="110" cy="56" r="6" fill="#123"/><path d="M92 74q8 10 16 0z" fill="#123"/>`,
  elem:c => `<path d="M66 156l-12-44 18-52 34-34 34 30 14 50-14 50z" fill="${c}"/><path d="M106 26l34 30 14 50-14 50h-34z" fill="${shade(c, .65)}"/><path d="M66 60l-36 14-10 40 28 6zM140 58l38 18 6 40-28 4z" fill="${shade(c, .82)}"/><path d="M80 66l16 6-14 8zM122 66l-14 6 12 8z" fill="#fff3a8"/><path d="M96 46l10-26 10 26z" fill="${shade(c, 1.4)}"/>`,
  treant:c => `<path d="M80 164q-4-60-2-106h42q4 50 2 106l-14-8-14 8z" fill="#5a4030"/><path d="M80 164q-4-60-2-106h16l-4 100z" fill="#7a5a42"/><path d="M78 90L38 74 30 50l18 14 34 4zM120 90l42-20 6-24-18 16-32 8z" fill="#5a4030"/><ellipse cx="100" cy="36" rx="56" ry="32" fill="${c}"/><ellipse cx="86" cy="26" rx="34" ry="18" fill="${shade(c, 1.3)}"/><path d="M84 76l12 4-10 6zM116 76l-10 4 8 6z" fill="#ffd84a"/>`,
  demon:c => `<path d="M124 60q50-40 66-8-20 0-24 24-20 0-36 14z" fill="${shade(c, .5)}"/>${biped(c, '#3a2030', {w:'sword2', face:`<path d="M82 22Q62 14 66-8q8 16 26 18zM116 22q20-8 16-30-8 16-26 18z" fill="#e8dcc0"/><circle cx="88" cy="36" r="3.4" fill="#b8ff4a"/><circle cx="106" cy="36" r="3.4" fill="#b8ff4a"/>`})}`,
  dragon:c => { const d = shade(c, .6); return `<path d="M100 66q30-70 92-60-20 12-18 34-16 0-18 20-24 6-40 26z" fill="${d}"/><path d="M130 116q46 8 62 36-50-4-76-14z" fill="${c}"/><path d="M80 126h16l-2 38H78zM118 124h18l4 40h-16z" fill="${d}"/><path d="M62 82q40-24 78 10 6 30-20 40H80q-24-14-18-50z" fill="${c}"/><path d="M74 110q20 16 50 12l-6 10H82z" fill="${shade(c, 1.5)}"/><path d="M70 100q-20-24-10-56l20-4q-2 30 18 44z" fill="${c}"/><path d="M16 50q22-26 58-18l6 24-34 10z" fill="${c}"/><path d="M58 32l22-22-4 28z" fill="#efe2bd"/><circle cx="52" cy="42" r="3.6" fill="#ffd84a"/>`; },
  naga:c => `<path d="M80 110q-10 40 40 40 50 0 60-26 4 40-60 40-70 0-66-50z" fill="${shade(c, .75)}"/>${biped(c, c, {w:'polearm', x:`<path d="M112 12l28-10-6 40z" fill="#d6884a"/>`}).replace(/<path d="M78 118.*?\/>/, '')}`,
};
const COLS = ['#8b6b4a','#6f7a86','#a0744a','#5f6f58','#94604a','#7a6a8a'];
const BYTYPE = {Beast:'wolf',Humanoid:'human',Undead:'skel',Demon:'demon',Elemental:'elem',Dragon:'dragon'};
// Looks come with the data: [kind, kind if undead, kind if the type is unknown, elemental hue, dragon hue, a number that varies colours, ...]
const PLAIN = name => { let h = 0; for (const x of name) h = (h * 31 + x.charCodeAt(0)) >>> 0; return [0, 'skel', 'human', 0, 0, h % 60]; };
G.monsterLook = (name, type) => {
  const [own, dead, other, hue, scale, h] = G.LOOKS[name] || PLAIN(name); let k = own || '';
  if (type === 'Undead' && dead) k = dead; if (type === 'Elemental' && k !== 'treant') k = 'elem'; if (!k) k = BYTYPE[type] || other;
  const pal = {kobold:['#b98a63','#866247'],trogg:['#746964','#99847a'],boar:['#80513c','#8c6049'],zombie:['#708460','#757c68'],scorpid:['#a75732','#632822'],bat:['#492b4b'],imp:['#bc5937','#873c6c'],finfolk:['#4f9a8a','#5a86b0','#7a9a4a'],ogre:['#b98a5a','#8a7ab0','#a0a05a'],troll:['#5f9a9a','#6a9a6a','#6f86b8'],elem:[['#8d8272','#a08a5a'],['#e2622c'],['#4a98c8'],['#9a6ad0']][hue],dragon:[['#b8472c','#4a7ab0'],['#4a4452'],['#4f8a4a']][scale],demon:['#8a3a5a','#5a4a8a','#a04a2a'],naga:['#5a8a9a','#6a7ab8'],treant:['#5f9a3f','#a8702c'],raptor:['#5f8f5a','#b06a3a','#4a7a9a'],quil:['#a8765a','#6f5a48'],human:0}[k] || COLS;
  const c = pal[h % pal.length]; return {kind:k, colour:c, cloth:['#8a2f2f','#3f5a86','#5a4a72','#6a6a3a','#4a4a4a','#8a5a2a'][h % 6]}; };
G.monster = (name, type) => { const {kind, colour, cloth} = G.monsterLook(name, type); return MON[kind](kind === 'human' ? '' : colour, cloth); };

// The sheet coordinates stay stable across bags, vendors, drops and inspection.
const weapons = ['s','S','d','a','A','m','M','P','T','wa2','ra','gu','sd','fi','ne','ba'];
const armor = ['he','sh','ch','wr','ha','wa','le','fe'];
const witch = {tr:8,of:9,elixir:11,fire:12,part:13,stone:14,bandage:15};
const supplies = {coin:0, cloth:1, meat:2, leather:3, herb:5, fish:6, ore:7,
  bar:8, gem:9, dust:10, food:11, potion:12, flask:12, bag:14, vendor:14,
  camp:14, ench:15};
G.icon = it => {
  const k = it.slot || it.cons?.kind || it.g, n = G.hint(it);
  let sheet = 'supplies', i = supplies[k] ?? 14, filter = '';
  if (weapons.includes(k)) { sheet = 'weapons'; i = weapons.indexOf(k); }
  else if (armor.includes(k)) {
    sheet = 'armor'; i = armor.indexOf(k);
    if (it.arm === 'c') sheet = 'witch';
    if (it.arm === 'l' && k !== 'wa') i += 8;
  } else if (Object.hasOwn(witch,k)) {
    sheet = 'witch'; i = k==='of' && /book|tome|grimoire|codex/i.test(n) ? 10 : witch[k];
  } else if (k === 'potion' && it.cons.t === 'mp') i = 13;
  else if (k === 'cloth' && !/Linen|Wool/.test(n)) { i = 4; filter = /Fel/.test(n) ? 'hue-rotate(-104deg)' : /Rune/.test(n) ? 'hue-rotate(130deg)' : /Mage/.test(n) ? 'hue-rotate(50deg)' : ''; }
  else if (k === 'coin') filter = it.v >= 10000 ? 'hue-rotate(25deg) brightness(1.5)' : it.v >= 100 ? 'grayscale(1) brightness(1.65)' : '';
  else if (k === 'ore' && !/Copper/.test(n)) filter = 'saturate(.15)';
  else if (k === 'bar' && /Copper|Bronze/.test(n)) filter = 'sepia(1) saturate(3)';
  else if (k === 'gem' && /Ruby|Garnet/.test(n)) filter = 'hue-rotate(195deg)';
  else if (k === 'gem' && /Sapphire|Aquamarine/.test(n)) filter = 'hue-rotate(62deg)';
  return `<span aria-hidden="true" class="sprite ${sheet}" style="background-position:${i%4*100/3}% ${Math.floor(i/4)*100/3}%;${filter ? 'filter:'+filter : ''}"></span>`;
};
}
