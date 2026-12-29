// The belt. Keep the light source at upper left and the silhouette readable at 32px.
// Paths are in 96ths of a tile. Gradient IDs are scoped to their destination.
{
const paint = (key, draw) => {
  let defs = '';
  const pigment = (name, colors, radial = false, axes = '') => {
    const id = 'belt-' + key + '-' + name, tag = radial ? 'radialGradient' : 'linearGradient';
    const stops = colors.split(' ');
    defs += `<${tag} id="${id}" ${axes || (radial ? 'cx=".35" cy=".28" r=".78"' : 'x2=".24" y2="1"')}>` +
      stops.map((s,i)=>`<stop offset="${i/(stops.length-1)}" stop-color="#${s}"/>`).join('') + `</${tag}>`;
    return 'url(#'+id+')';
  };
  const path = (d, fill, line, width=2) => `<path d="${d}" fill="${fill}"${line?` stroke="${line}" stroke-width="${width}"`:''}/>`;
  const ink = '#160d12', line = (d,c,w)=>path(d,'none',c,w);
  const dot = (x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const group = (t,s)=>`<g transform="${t}">${s}</g>`;
  const gold = pigment('g','fff7ba f5b955 9b4820 f8bb52 773614');
  const brass = pigment('b','fffccd f7c05c a85c24 58220f',true);
  const gleam = (x,y,r)=>group(`translate(${x} ${y}) scale(${r})`,path('M0 -1L.12 -.15L.81 0L.14 .12L0 1L-.14 .12L-.85 0L-.12 -.14Z','#fffde0'));
  const face = draw({pigment,path,line,dot,group,gold,brass,ink,gleam});
  const rim = pigment('v','03030a00 03030a00 03030a00 03030a00 03030a8f',true,'cx=".5" cy=".5" r=".66"');
  return `<svg viewBox="0 0 96 96" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round"><defs>${defs}</defs>${face}<rect width="96" height="96" fill="${rim}" stroke="#090605" stroke-width="3"/></svg>`;
};
const belt = {
// Last light on the high road. The pale switchback doubles as the sun's reflection.
adv:paint('adv',({pigment,path,line,dot,group,gold,ink})=>{
  const sky=pigment('sky','fffecc ffd962 d76a33 742f43 1e2543',true,'cx=".61" cy=".46" r=".62"');
  const hill=pigment('hill','b75424 62432a 304335 101e22');
  const trail=pigment('light','ffef95 ffcd69 fffccb f69740 972b12');
  const pine=(x,y,k,c)=>group(`translate(${x} ${y}) scale(${k})`,path('M0 -52L-7 -32L-3 -34L-11 -19L-6 -21L-17 -3L-2 -7L-2 5H2V-7L16 -4L7 -20L10 -19L3 -34L6 -32Z',c));
  return path('M0 0H96V96H0Z',sky)+
    path('M3 25L30 24L48 29L18 28ZM38 14L68 20L94 17L74 17L60 13Z','#ffb654')+
    dot(58,42,13,'#fffee0')+
    path('M0 13L15 26L23 21L45 45L50 41L63 51L90 23L96 26V75H0Z','#7a3540')+
    path('M23 21L45 45L35 39L31 38L32 34L28 35ZM50 41L61 49L57 49ZM90 23L66 49L79 41L77 39L85 36Z','#ffa857')+
    path('M0 30Q23 47 55 50Q84 39 96 35V96H0Z',hill)+
    path('M0 60L39 55L23 61L16 68ZM65 56L96 49V60L82 56Z','#cc7829')+
    pine(85,54,.63,'#36252a')+pine(72,55,.34,'#45322d')+pine(32,54,.36,'#342326')+
    path('M51 48C17 54 91 53 53 62C26 67 1 68 13 96H90C67 77 25 83 59 67C96 49 31 55 51 48Z',trail,'#662913',1)+
    line('M48 65Q13 72 36 89M58 54Q74 55 57 62','#fff7a8',2)+
    path('M0 62L20 60L34 71L16 68L39 83L23 80L30 96H0ZM96 52L78 61L86 61L60 71L79 67L66 77L91 96H96Z','#101f21')+
    pine(96,65,1.27,'#09181d')+pine(7,66,1.45,'#0d1a1f')+pine(22,66,.74,'#122427')+
    path('M2 9L8 26L6 26L11 35L7 34L8 40L3 37L0 39ZM0 43L9 38L6 44L12 46L9 48L15 51L0 58ZM90 36L95 32L96 51L89 49L93 45L89 46L94 38Z','#1b302b')+
    path('M0 73L19 77L10 79L24 83L6 83L14 85L0 90ZM78 74L91 65L88 71L96 69L96 74L89 75L96 80ZM22 62L39 60L31 62Z','#3e4835')+
    path('M38 82L66 86L57 87L77 95H63ZM38 77L45 76L57 79ZM52 63L60 62L58 64Z','#aa4b19')+
    line('M2 17L13 39M2 45L13 51M25 60L41 57M71 64L85 60M45 69L57 65M33 81L48 90','#f9b552',.9)+
    line('M42 18L50 22L49 23L55 19M28 13L35 16L41 13','#522025',1.3)+
    line('M10 40L16 49L13 49L19 59M23 38L26 45M89 43L83 54','#b97830',1.6);
}),
// A worn field chart, foxed at the creases and marked in red sealing wax.
map:paint('map',({pigment,path,line,dot,group,gold,brass,ink,gleam})=>{
  const page=pigment('page','b76f31 ffe097 fff1b3 b27a3d 60331e',false,'x2="1" y2=".1"');
  const shade=pigment('fold','ffe6a1 c3874b 985526 e8ae61');
  return path('M0 0H96V96H0Z',pigment('bg','508482 193a3a 06141a',true))+
    group('rotate(-12 48 48)',
    path('M9 16L36 9L60 19L87 11L85 44L89 47L85 83L59 89L31 78L4 87L8 49L13 44L8 43Z',page,ink,4)+
    path('M36 10L60 19L59 87L31 77Z',shade,'#965125')+
    path('M60 20L86 12L83 41L87 47L84 81L59 87Z',page,'#6f3619')+
    line('M10 21L36 14L60 24L83 17L81 42M11 54L9 80L32 73L58 83L81 77L83 51','#995d2a',1.8)+
    path('M11 34L18 22L22 28L26 23L32 35L27 31L23 34L18 26ZM38 67L46 53L50 60L55 58L57 75L48 66L46 70Z','#773a1c')+
    line('M13 45Q27 38 27 54Q29 69 41 49Q47 40 53 47Q65 55 74 39','#733518',3).replace('/>',' stroke-dasharray="4 6"/>')+
    path('M12 37L13 34L20 36L19 31L21 35L28 34L27 38L19 39L17 42L12 44ZM38 30L40 27L44 29L49 26L46 33L43 33L42 37L39 34ZM67 59L69 54L73 56L77 53L76 59L73 63L68 62Z','#795622')+
    line('M36 22Q44 22 49 33T54 58L54 65M77 51L68 55L64 66L73 78','#657a6a',1.7)+
    line('M44 21L54 24M50 26L54 28M67 68L76 67M65 70L74 70M14 27L17 23M20 24L22 26M39 69L45 57','#87571b',1)+
    line('M34 13L30 69M62 22L60 78','#ffe6a4',2)+
    line('M62 31L81 49M81 27L64 49','#ad2212',6)+
    line('M63 29L74 39M77 29L69 39','#ff6341',1.6))+
    dot(22,69,17,ink)+dot(22,68,15,gold)+dot(22,68,11,'#342519')+
    line('M10 63L13 65M16 57L18 60M26 77L28 80M31 72L34 74M20 77L20 80M27 58L29 56M12 71L9 72','#f5bc6a',1.6)+
    path('M16 82L18 65L30 53L27 70Z','#fef9ca')+
    line('M10 63L13 65M16 57L18 60M26 77L28 80M31 72L34 74M20 77L20 80M27 58L29 56M12 71L9 72','#f5bc6a',1.6)+
    path('M16 82L22 68L27 70Z','#be3119')+gleam(13,57,10);
}),
// Three-quarter great helm. A scarlet plume, a blue-steel visor and a gilt comb.
chr:paint('chr',({pigment,path,line,dot,group,gold,brass,ink,gleam})=>{
  const visor=pigment('v1','334257 91adbd f4ffff 63768b 243146 668398 182338',false,'x2=".96" y2=".15"');
  const dome=pigment('dome','faffff 9fc0d4 4b607a 142436 070d1e',true);
  const plume=pigment('plume','ffbe80 ff5141 a51427 650b2b 24071b');
  return path('M0 0H96V96H0Z',pigment('bg','995a36 411927 080816',true))+
    path('M28 34Q17 -1 56 5Q80 10 93 28L79 22L90 36L75 31L82 44L43 30Z',plume,ink,3)+
    path('M33 29Q28 9 50 10Q32 14 36 31M44 31Q47 10 68 17Q52 17 49 31M60 32Q67 22 75 27L73 34L63 29Z','#750e22')+
    line('M27 17Q36 2 60 10M51 16Q59 11 74 20','#ff8870',2.5)+
    path('M12 52C12 13 73 8 81 48L87 73L68 88L31 92L11 75Z',dome,ink,4)+
    path('M40 18Q65 12 80 44L73 46Q66 20 40 18Z',gold,ink,2)+
    path('M31 22L43 20Q27 27 35 44L29 48L21 46Q20 29 31 22Z',gold,ink)+
    path('M9 46L31 41L67 47L57 63L34 73L11 63Z','#06050c',ink,4)+
    path('M10 46L31 39L70 46L64 52L37 51L35 67L28 64L27 50L9 53Z',gold,ink)+
    path('M9 60L30 54L52 58L71 48L65 74L36 92L13 78Z',visor,ink,3)+
    path('M30 55L35 89L12 77L9 62Z','#1b2738')+
    line('M11 61L30 55L50 60L67 52M34 86L62 72','#d9e7eb',2.3)+
    line('M40 65L41 79M48 65L48 75M56 63L55 71M17 67L19 76M24 65L26 80',ink,4)+
    line('M31 60L34 87','#fff2b4',3)+
    path('M37 35Q45 22 57 26L44 27L39 36L45 33L42 37ZM39 24Q54 15 68 34L52 24L56 27Z','#e1faff')+
    line('M12 69L30 83M12 73L23 80M42 68L54 79M54 64L63 70M58 63L64 67M55 42L45 35M61 43L58 39','#17162288',1)+
    line('M12 75L30 86M41 66L54 76M12 55L25 51M41 54L53 55M76 52L80 67M74 72L67 84','#d9e4e9',1)+
    path('M27 44L31 44L33 62L30 63Z','#f5b253')+
    dot(17,47,1.7,brass)+dot(51,48,1.7,brass)+dot(31,31,1.6,brass)+
    dot(69,52,10,ink)+dot(69,51,8,brass)+dot(69,51,4,'#391420')+
    line('M71 68L80 62L74 76L66 82','#e7b353',3)+gleam(30,41,13);
}),
// Oilskin satchel with a rolled travelling blanket and a kite-shaped brass clasp.
bags:paint('bags',({pigment,path,line,dot,group,gold,brass,ink,gleam})=>{
  const hide=pigment('hide','eca856 b6622e 843811 421c12 1c0c10',true);
  const flap=pigment('flap','75411e f2af5f c26227 833a15 381710');
  const bed=pigment('bed','c7e6c9 519a87 1d665d 123332 0a141c');
  return path('M0 0H96V96H0Z',pigment('bg','623737 2f1a24 090b17',true))+
    group('rotate(-8 48 48)',
    path('M26 22Q28 -3 57 9L63 21L51 23Q44 9 36 16L34 24Z',hide,ink,3)+
    path('M18 27L70 25Q84 32 88 62L86 79L66 87L16 85Q3 84 7 64Z',hide,ink,4)+
    path('M66 43Q76 45 86 55L87 77L69 82Z',hide,ink,2.5)+
    line('M73 48L82 52L80 72L74 76M14 34L11 74Q8 82 19 81H62L68 75L66 40','#e69753',2.4)+
    path('M17 28L66 24Q78 26 78 39L69 36L65 58Q37 72 9 56Z',flap,ink,4)+
    line('M16 36L13 53Q36 66 61 55L64 44','#efb86e',1.6).replace('/>',' stroke-dasharray="3 4"/>')+
    path('M32 30L47 29L44 71L35 78L29 69Z',hide,ink)+
    path('M17 14L76 12C89 16 88 37 77 38L15 39C1 38 3 15 17 14Z',bed,ink,3)+
    line('M14 17L69 15M68 20L36 22M29 26L17 28','#aecc9d',1.6)+
    path('M19 13L30 12Q23 23 27 40L17 40Q11 27 19 13ZM60 12L70 12Q63 26 69 38H59Q54 25 60 12Z',hide,ink)+
    line('M19 28L25 28M58 26L64 26',gold,6)+
    path('M39 40L55 54L37 71L20 56Z',gold,ink,3)+
    path('M38 47L47 54L37 63L28 56Z','#411820',ink,1.4)+dot(37,55,5,brass)+
    path('M15 58L29 66L29 70L21 68L15 75ZM47 66L48 74L57 66L64 60ZM44 40L51 46L63 39Z','#37120a')+
    path('M17 42L31 42L20 45L28 48L16 48ZM48 64L55 62L49 68ZM17 81L22 77L38 80Z','#e09c5b')+
    line('M73 31C89 34 84 11 75 16Q68 24 75 30Q81 31 80 23Q79 17 76 22L76 25','#142020',2)+
    line('M74 18Q81 12 82 22M34 50L39 46L46 52M16 60L13 77L21 79M69 57L68 74M29 29L58 25M29 34L47 32','#d2ca9c',1)+
    dot(19,71,3,brass)+dot(56,71,3,brass)+gleam(29,48,10));
}),
// Stamped gold, scored edges and a loose emerald in the foreground.
mkt:paint('mkt',({pigment,path,line,dot,group,gold,brass,ink,gleam})=>{
  const coin=pigment('coin','fffc98 ffb923 b5520f 833908 e4861e',true);
  const edge=pigment('edge','9b4c13 ffd43f 924009 421c11 f8a626 663118',false,'x2="1" y2="0"');
  const stack=(x,y,n)=>group(`translate(${x} ${y})`,Array.from({length:n},(_,i)=>group('translate(0 '+(-8*i)+')',
    path('M-21 0V7Q-2 20 21 7V0Z',edge,ink,2)+
    path('M-21 0C-21 -11 21 -11 21 0C21 10 -21 10 -21 0Z',coin,'#ffd549',2)+
    line('M-16 -3Q-9 -8 6 -6M-14 6Q-5 9 9 7','#fff2a1',2))).join(''));
  return path('M0 0H96V96H0Z',pigment('bg','81462a 482027 0d0915',true))+
    stack(68,58,6)+stack(28,70,4)+
    group('translate(31 35) rotate(-28) scale(.9 1)',
    dot(0,3,27,ink)+dot(0,2,25,edge)+dot(0,0,24,coin)+
    dot(0,0,20,'#843009')+dot(0,0,17,coin)+
    path('M-13 -9L-5 -3L0 -14L5 -3L13 -9L10 5L-10 5Z',gold,'#77330a',2)+
    line('M-9 9H9','#ffc83b',3)+line('M-23 -3Q-17 -24 3 -24','#ffffad',3))+
    stack(48,77,2)+
    path('M52 64L63 51L80 49L92 60L89 78L68 89L55 78Z','#0a5b46',ink,3)+
    path('M52 64L63 51L80 49L91 60L82 62L74 55L63 61L61 71Z','#7bfdb7')+
    path('M61 71L63 61L74 55L82 62L80 73L68 78Z','#26ad71')+
    path('M68 88L80 73L82 62L91 60L88 78Z','#073537')+
    path('M74 55L63 61L61 71L67 63ZM55 78L68 88L68 78Z','#bdffd6')+
    path('M62 70L69 69L76 56L80 62L72 71L68 77ZM85 62L90 60L84 74L77 80ZM57 70L62 72L63 77Z','#69ed97')+
    path('M72 68L83 62L79 73L70 78Z','#118864')+
    path('M56 65L68 74L60 74ZM87 65L90 60L90 68Z','#c6ffd1')+
    line('M11 64L11 68M15 66L15 70M19 67L19 71M23 69L23 72M13 74V77M17 75V79M21 77V81M28 79V83M32 81V85M36 83V87M40 84V88M80 25V29M84 24V27','#662505',1.2)+
    line('M47 36Q34 52 18 42M30 19L32 21M17 33L20 33M41 25L44 23M38 74L49 72M61 16L73 16','#ffec86',1.5)+
    gleam(17,14,14)+gleam(74,55,11);
}),
// Two companions facing each other in the torchlight.
soc:paint('soc',({pigment,path,line,dot,group,gold,brass,ink,gleam})=>{
  const skin=pigment('skin','ffe7ae ffac6c a34b30 462125');
  const elf=pigment('elf','ffebd5 e4ac9a 8c567e 392137');
  const hood=pigment('hood','8be3cf 1e8a8b 135069 182039 0a1221',true);
  const braid=pigment('hair','fff7c5 e4a33f 8d3b1c 431827');
  const cloak=pigment('cloak','ff8a71 992b32 431327 140e18',true);
  return path('M0 0H96V96H0Z',pigment('bg','fffccd f4ac58 773641 231925',true,'cx=".49" cy=".27" r=".73"'))+
    path('M2 70L6 38Q9 12 29 18L41 29L37 57L32 67L48 85V96H0Z',hood,ink,3)+
    path('M20 27L36 29L38 39L45 50L39 51L37 61L25 64L16 51L13 36Z',skin,ink,2.5)+
    path('M17 43L25 53L39 53L37 65L26 70L15 59Z','#5a2a20',ink,1.5)+
    line('M28 40L37 42M34 56L38 56','#371720',2.5)+
    path('M2 60Q-2 11 22 13Q34 9 42 30Q28 26 23 39Q19 55 33 69L3 80Z',hood,ink,3)+
    line('M39 28Q21 24 18 44Q16 53 29 67','#8ce1d1',3)+
    path('M0 80Q8 59 37 62L46 86L57 96H0Z',hood,ink,3)+
    line('M6 76Q26 63 37 66L46 86M0 90L22 74',gold,3)+dot(32,76,6,brass)+
    path('M60 22Q86 -4 95 29L96 80L71 85L55 54Z',braid,ink,3)+
    path('M61 23L57 37L50 47L56 49L58 57L66 59L65 72L81 68L77 47L93 25L73 33L68 25Z',elf,ink,2.5)+
    line('M58 40L66 36M56 52L62 51','#452033',2)+
    path('M55 30Q62 5 81 13L93 27Q77 15 75 26L79 35L72 52L74 71L65 76Q72 53 68 37L68 27Z',braid,ink,2)+
    line('M59 25Q69 11 81 16M68 26L72 43M75 30L74 39','#fff3b9',2.5)+
    path('M43 96L51 75L65 62Q90 50 96 76V96Z',cloak,ink,3)+
    path('M4 38L16 22L8 48L6 59L8 35ZM21 36L27 31L24 45L28 57Q20 53 21 36ZM3 74L12 48L17 55L12 67Z','#194852')+
    path('M64 63L78 57L88 67L81 65L71 65L60 72ZM76 22L89 25L82 30L77 26ZM55 45L58 39L60 44Z','#ffb673')+
    line('M4 42Q12 8 32 22M8 57Q10 42 16 31M23 53L27 59M13 77L26 72L20 77M64 43L61 47M60 33L66 34M86 22L92 28M79 27L87 26','#e3ded3',1.2)+
    line('M26 45L32 51L31 54M26 58L30 64M27 79L18 89L23 85M60 40L60 43M35 41L35 44M83 34L82 49L88 39M52 90L67 78L64 91','#34161b',1.8)+
    line('M52 77L69 62Q86 58 93 72M77 70L94 84',gold,3)+dot(63,75,6,brass)+gleam(61,71,8);
})
};
globalThis.WI.emblem = key => Object.hasOwn(belt,key) ? belt[key] : '';
}
