// Real-time PvP duel engine. No page code, so the same file runs in the browser, in Node tests and on a server.
// Fixed 0.05 s steps and a seeded random number: a fight replays exactly from its seed and inputs. Nothing here may use Math.random or Date.
// Spells, racials, counters and crowd control follow docs/pvp-matchups.md. The numbers are ours, tuned for a fight of about half a minute.
// Ability and class ids are permanent (they are stored). Display names live in names.js, so renaming never touches the rules.
(function (root) {
'use strict';
const STEP = .05, QUEUE = .4, RUN = 7, REACH = 5, BODY = 1.6, HANDS_OFF = 3, ESCAPE = 45, DR = 18, CALM = 4.5;
const HARD = ['stun', 'fear', 'incap', 'turnsheep', 'blind', 'sleep', 'charm'], SOFT = ['incap', 'turnsheep', 'blind', 'sleep', 'charm']; // HARD: can't act. SOFT: any damage ends it
// Browsers may disagree on the last digit of Math.sin and friends, which would make a phone and the server drift apart. These use only + - * / and square root, which are exact everywhere.
const PI = 3.141592653589793, TAU = 6.283185307179586, hypot = (x, y) => Math.sqrt(x * x + y * y);
const sin = x => { x -= TAU * Math.floor(x / TAU + .5); if (x > PI / 2) x = PI - x; else if (x < -PI / 2) x = -PI - x; const q = x * x; return x * (1 - q / 6 * (1 - q / 20 * (1 - q / 42 * (1 - q / 72 * (1 - q / 110 * (1 - q / 156 * (1 - q / 210))))))); }, cos = x => sin(x + PI / 2);
const atan = z => { let k = 0; while (k < 3) { z = z / (1 + Math.sqrt(1 + z * z)); k++; } const q = z * z; return 8 * z * (1 - q * (1 / 3 - q * (1 / 5 - q * (1 / 7 - q * (1 / 9 - q * (1 / 11 - q / 13)))))); };
const atan2 = (y, x) => x === 0 && y === 0 ? 0 : Math.abs(x) >= Math.abs(y) ? atan(y / x) + (x < 0 ? y < 0 ? -PI : PI : 0) : (y > 0 ? PI / 2 : -PI / 2) - atan(x / y);
const own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);

// ---------------------------------------------------------------- abilities
// school. cost: in the class resource (or `pool`). cd, off (no global cooldown), cast, chan (channelled for `cast` seconds), range [min, max], melee if left out. me: cast on yourself.
// On the enemy: dmg, dmgPer (per combo point), dot [total, seconds], leech, cc [kind, seconds, diminishing group], ccPer, slow [amount, seconds], kick (locks that school), wound, breakarmor, strip (magic buffs removed), burn (mana), foe {dur, mods}.
// On yourself: heal, hot [total, seconds], abs [amount, seconds], buff {dur, mods}, frees (crowd control it ends, and so may be pressed during), use (pressed during, without ending it), cures (debuff types), gain, push (yards), reset (cooldowns).
// need: stealth, behind, foeBelow, foeHeld, dodged, parried, guarded, calm, cat. form: stance or shape it needs, taken automatically.
const P = {school:'physical'}, N = {school:'nature'}, S = {school:'shadow'}, H = {school:'holy'}, I = {school:'frost'}, R = {school:'fire'}, X = {school:'arcane'};
const A = {
  // ---- warrior
  triumphantblow:{...P, cd:30, dmg:150, need:'kill'},
  charge:{...P, cd:15, range:[8, 25], leap:1, cc:['stun', 1, 'charge'], gain:15, form:'battle', need:'fresh'}, cutoff:{...P, cost:10, cd:25, range:[8, 25], leap:1, dmg:60, cc:['stun', 3, 'stun'], form:'berserker'},
  hamstring:{...P, cost:10, dmg:50, slow:[.5, 10]}, cripplinghowl:{...P, cost:10, near:10, slow:[.5, 6]}, gash:{...P, cost:10, dmg:30, dot:[260, 15], bleed:1}, breakarmor:{...P, cost:12, dmg:60, breakarmor:1},
  valiantblow:{...P, cost:15, dmg:170}, heavyblow:{...P, cost:15, cast:1, dmg:260, cd:8}, grievousstrike:{...P, cost:30, cd:6, dmg:340, wound:[.5, 10]}, overwhelm:{...P, cost:5, cd:5, dmg:270, need:'dodged', sure:1, form:'battle'}, impalingthrust:{...P, cd:15, dmg:200, gain:15},
  finishoff:{...P, cost:15, dmg:430, need:'foeBelow', below:.2}, spinningblades:{...P, cost:25, cd:10, dmg:270, aoe:5, most:4, form:'berserker'}, bloodluststrike:{...P, cost:30, cd:6, dmg:310}, wildswings:{...P, me:1, cd:15, off:1, buff:{dur:8, inp:1.05}},
  payback:{...P, cost:5, cd:5, dmg:220, need:'guarded', form:'defensive'}, shieldcrush:{...P, cost:20, cd:6, dmg:300, strip:1, shield:1}, skullrattle:{...P, cost:15, cd:45, dmg:90, cc:['stun', 4, 'stun']},
  shieldbutt:{...P, shield:1, cost:10, cd:12, off:1, dmg:40, kick:6, form:'defensive'}, pommelstrike:{...P, cost:10, cd:10, off:1, dmg:40, kick:4, form:'berserker'}, disarm:{...P, cost:20, cd:60, cc:['disarm', 8, 'disarm'], form:'defensive'}, shout:{...P, cost:25, cd:120, near:10, cc:['fear', 6, 'fear']},
  witheringshout:{...P, cost:10, near:10, foe:{dur:20, outPhys:.88}}, groundslam:{...P, cost:20, cd:6, near:8, dmg:70, foe:{dur:12, haste:.85}}, warcry:{...P, me:1, cost:10, buff:{dur:90, outPhys:1.1}},
  berserkfury:{...P, me:1, cd:30, off:1, use:['fear', 'incap'], frees:['fear', 'incap'], gain:10, buff:{dur:10, imm:['fear', 'incap']}, form:'berserker'}, boilingblood:{...P, me:1, cd:60, off:1, gain:25}, deathoath:{...P, me:1, cost:10, cd:120, frees:['fear'], buff:{dur:20, outPhys:1.2, inp:1.05, imm:['fear']}},
  raiseshield:{...P, me:1, cost:10, cd:6, off:1, buff:{dur:5, block:.75}, shield:1, form:'defensive'}, ironbulwark:{...P, me:1, cd:300, off:1, buff:{dur:8, inp:.35}, shield:1, form:'defensive'}, finalstand:{...P, me:1, cd:300, off:1, healPct:.3}, strikeback:{...P, me:1, cd:300, buff:{dur:12, thorns:150}, form:'battle'}, abandon:{...P, me:1, cd:300, buff:{dur:12, crit:.6, inp:1.2, imm:['fear']}, form:'berserker'},
  // ---- paladin
  sigilvirtue:{...H, me:1, cost:4, buff:{dur:30, onhit:45}, tag:'seal'}, sigilauthority:{...H, me:1, cost:6, buff:{dur:30, proc:190}, tag:'seal'}, sigiljustice:{...H, me:1, cost:6, buff:{dur:30, stunhit:.2}, tag:'seal'}, judge:{...H, cost:5, cd:9, off:1, range:[0, 10], dmg:200}, swiftverdict:{...H, cost:4, cd:10, off:1, range:[0, 20], dmg:150},
  sacredstrike:{...H, cost:5, cd:6, dmg:240, weapon:1}, hallowedground:{...H, cost:9, cd:8, near:8, dot:[190, 8]}, banishevil:{...H, cost:8, cd:15, range:[0, 30], dmg:330, need:'undead'}, hammerreckoning:{...H, cost:7, cd:6, cast:.5, range:[0, 30], dmg:370, need:'foeBelow', below:.2}, sacredjolt:{...H, cost:9, cd:15, range:[0, 20], dmg:240, heal:160},
  hammer:{...H, cost:4, cd:45, range:[0, 10], cc:['stun', 5, 'stun']}, atonement:{...H, cost:4, cd:60, range:[0, 20], cc:['incap', 6, 'incap']}, repelevil:{...H, cost:4, cd:30, cast:1, range:[0, 20], petcc:12, need:'evil', cc:['fear', 6, 'fear']},
  sacredlight:{...H, me:1, cost:12, cast:2.5, heal:760}, gleamlight:{...H, me:1, cost:5, cast:1.5, heal:330}, healinghands:{...H, me:1, cd:900, healPct:1, drainAll:1}, blessedfavor:{...H, me:1, cd:120, off:1, next:{crit:1}, buff:{dur:20}}, vigillight:{...H, me:1, cost:8, cd:20, hot:[335, 6]},
  bubble:{...H, me:1, cd:300, use:['fear'], frees:['fear', 'root', 'slow'], buff:{dur:10, immAll:1, out:.5}, cures:['magic', 'poison', 'disease', 'curse', 'bleed'], tag:'forbear'}, wardingblessing:{...H, me:1, cost:4, cd:180, cures:['bleed'], buff:{dur:8, immPhys:1, noswing:1}, tag:'forbear'}, knightbulwark:{...H, me:1, cost:5, cd:180, abs:[1800, 8], tag:'forbear'},
  freedom:{...H, me:1, cost:5, cd:25, frees:['root', 'slow'], buff:{dur:10, imm:['root', 'slow']}, magic:1}, purify:{...H, me:1, cost:5, cures:['magic', 'poison', 'disease'], n:1}, sacredshield:{...H, me:1, cost:7, cd:10, buff:{dur:10, block:.3, onBlock:60}, shield:1},
  // ---- hunter
  steadyshot:{...P, cost:9, cd:6, cast:2.5, range:[8, 38], dmg:470, shot:1}, longshot:{...P, cost:9, cd:20, cast:2, range:[8, 45], dmg:480, shot:1}, multi:{...P, cost:8, cd:10, range:[8, 38], dmg:240, shot:1, aoe:8, most:3}, arcane:{...X, cost:7, cd:6, range:[8, 38], dmg:200}, snakebitearrow:{...N, cost:6, range:[8, 38], dot:[290, 15], kind:'poison'}, drainingarrow:{...N, cost:6, cd:12, range:[8, 38], foe:{dur:8, drain:5}, kind:'poison'},
  dazingshot:{...P, cost:4, cd:12, range:[8, 38], dmg:30, slow:[.5, 4], shot:1}, disorientingshot:{...P, cost:5, cd:30, range:[0, 15], dmg:40, cc:['incap', 4, 'trap'], shot:1}, talonstrike:{...P, cost:5, cd:6, dmg:240}, weaselbite:{...P, cost:4, cd:5, dmg:200, need:'dodgedMe'}, wing:{...P, cost:4, dmg:40, slow:[.5, 8]}, runningkick:{...P, cost:5, cd:6, dmg:220, push:0, slow:[.3, 3]}, answeringblow:{...P, cost:4, cd:5, dmg:160, cc:['root', 5, 'root'], need:'parried'},
  trap:{...I, cost:5, cd:30, near:6, arm:1.2, cc:['incap', 8, 'trap'], group:'trap'}, chillingtrap:{...I, cost:5, cd:30, near:8, arm:1.2, slow:[.6, 10], group:'trap'}, firetrapx:{...R, cost:6, cd:30, near:6, arm:1.2, dot:[380, 12], group:'trap'}, flare:{...R, cost:3, cd:20, sees:1, range:[0, 40]}, mark:{...X, cost:3, range:[0, 40], foe:{dur:60, inShot:1.1, seen:1}},
  frightenbeast:{...N, cost:5, cast:1.5, cd:20, range:[8, 30], cc:['fear', 7, 'fear'], petcc:7, need:'beast'}, playdead:{...P, me:1, cost:4, cd:30, off:1, dropcast:1}, leapback:{...P, me:1, cost:4, cd:25, push:12}, parryingstance:{...P, me:1, cd:180, buff:{dur:10, dodge:.25, parry:.25}}, quickdraw:{...P, me:1, cost:5, cd:180, buff:{dur:15, haste:1.4}}, cheetahstride:{...N, me:1, cost:3, buff:{dur:12, spd:1.3, dazed:1}, tag:'aspect'},
  hawk:{...P, cost:5, cd:9, range:[0, 38], dot:[210, 9]}, menace:{...P, cost:5, cd:60, range:[0, 38], cc:['stun', 3, 'stun'], petOnly:1}, beastfury:{...P, me:1, cost:6, cd:100, buff:{dur:15, pet:1.6, out:1.1}, petOnly:1},
  // ---- rogue
  sneak:{...P, me:1, cd:10, off:1, sneak:1, need:'calm'}, lowblow:{...P, cost:45, dmg:40, cc:['stun', 4, 'stun'], cp:2, need:'stealth'}, ambush:{...P, cost:55, dmg:520, cp:1, need:'stealthBehind'}, stranglewire:{...P, cost:45, dot:[330, 15], bleed:1, cp:1, need:'stealthBehind'}, knockout:{...P, cost:40, range:[0, 6], cc:['incap', 8, 'incap'], need:'knockout', quiet:1},
  wickedstrike:{...P, cost:42, dmg:180, cp:1}, backthrust:{...P, cost:55, dmg:330, cp:1, need:'behind'}, openvein:{...P, cost:35, dmg:215, cp:1}, maim:{...P, cost:55, dmg:320, cp:2}, shiv:{...P, cost:20, cd:10, dmg:120, cp:1}, phantomstrike:{...P, cost:38, cd:20, dmg:200, cp:1, buff:{dur:7, dodge:.15}}, riposte:{...P, cost:10, cd:6, dmg:230, cc:['disarm', 5, 'disarm'], need:'parried'},
  disembowel:{...P, cost:32, fin:1, dmg:60, dmgPer:105}, deepbleed:{...P, cost:25, fin:3, dot:[130, 14], dotPer:80, bleed:1}, slice:{...P, me:1, cost:22, fin:1, buff:{dur:15, haste:1.3}}, findgap:{...P, cost:25, fin:3, foe:{dur:20, inPhys:1.12}}, markedgrave:{...P, cost:30, cd:30, fin:4, dmgPer:135}, gutpunch:{...P, cost:25, cd:20, fin:1, cc:['stun', 1, 'gutpunch'], ccPer:1},
  eyejab:{...P, cost:40, cd:10, dmg:30, cc:['incap', 4, 'incap'], cp:1, need:'front'}, blind:{...P, cost:28, cd:180, range:[0, 10], cc:['blind', 8, 'blind'], kind:'poison'}, kick:{...P, cost:25, cd:10, off:1, dmg:40, kick:5}, sprint:{...P, me:1, cd:180, off:1, buff:{dur:12, spd:1.6}}, sidestep:{...P, me:1, cd:180, off:1, buff:{dur:12, dodge:.5}},
  disappearx:{...P, me:1, cd:180, off:1, frees:['root', 'slow'], sneak:1, disappearx:1}, forethought:{...P, me:1, cd:480, reset:['disappearx', 'sidestep', 'sprint', 'blind', 'gutpunch', 'iceveins']}, iceveins:{...P, me:1, cd:120, off:1, next:{crit:1}, buff:{dur:20}}, plannedkill:{...P, cd:60, off:1, range:[0, 30], cp:2, need:'stealth', quiet:1}, racingpulse:{...P, me:1, cd:180, off:1, buff:{dur:12, regen:2}}, stormblades:{...P, me:1, cost:20, cd:90, off:1, buff:{dur:12, haste:1.25}},
  // ---- priest
  mindcontrol:{...S, cost:10, cd:30, cast:1.5, range:[0, 30], cc:['charm', 6, 'charm'], kind:'magic', need:'mind'},
  pain:{...S, cost:6, range:[0, 32], dot:[330, 18], kind:'magic'}, raveningplague:{...S, cost:9, cd:60, range:[0, 30], dot:[340, 16], leech:1, kind:'disease'}, mindspike:{...S, cost:7, cd:8, cast:1.5, range:[0, 30], dmg:370}, mindlash:{...S, cost:6, cast:3, chan:3, range:[0, 24], dmg:300, slow:[.5, 3]}, death:{...S, cost:6, cd:12, range:[0, 30], dmg:320, recoil:.12}, leechingembrace:{...S, cost:3, range:[0, 30], foe:{dur:60, vamp:.2}, kind:'magic'},
  smite:{...H, cost:7, cast:2, range:[0, 30], dmg:300}, sacredflame:{...H, cost:8, cd:10, cast:2.5, range:[0, 30], dmg:300, dot:[100, 8], kind:'magic'}, contrition:{...H, cost:8, cd:10, cast:2, chan:3, moving:1, range:[0, 30], dmg:400}, contritionheal:{...H, me:1, cost:8, cd:10, cast:2, chan:3, moving:1, heal:480, group:'contrition'}, sacredburst:{...H, cost:7, near:10, dmg:120, heal:90}, searmana:{...S, cost:8, cast:2.5, range:[0, 30], dmg:120, burn:22},
  wordwarding:{...H, me:1, cost:10, cd:10, abs:[480, 30], magic:1}, restorex:{...H, me:1, cost:8, hot:[430, 15], magic:1}, flash:{...H, me:1, cost:8, cast:1.5, heal:400}, greatheal:{...H, me:1, cost:12, cast:2.5, heal:760}, travelingprayer:{...H, me:1, cost:7, cd:10, buff:{dur:30, mend:[150, 5]}, magic:1}, lastprayer:{...H, me:1, cd:300, heal:700},
  scream:{...S, cost:6, cd:27, near:8, cc:['fear', 6, 'fear'], kind:'magic'}, silence:{...S, cost:7, cd:45, off:1, range:[0, 24], cc:['silence', 5, 'silence'], kick:3, kind:'magic'}, unravelenemy:{...H, cost:6, range:[0, 30], strip:2}, unravelmagic:{...H, me:1, cost:6, cures:['magic'], n:2}, purgedisease:{...H, me:1, cost:4, cures:['disease'], n:9}, wardfear:{...H, me:1, cost:4, cd:30, buff:{dur:180, ward:1}, magic:1}, surgepower:{...H, me:1, cost:5, cd:150, buff:{dur:15, outMagic:1.2}, magic:1}, shadeform:{...S, me:1, cost:8, shift:'shadow'}, clearmind:{...H, me:1, cd:120, off:1, next:{free:1, crit:1}, buff:{dur:20}},
  // ---- shaman
  manatide:{...N, me:1, cd:120, tag:'waterTotem', buff:{dur:12}},
  earth:{...N, cost:7, cd:6, range:[0, 20], dmg:190, kick:2, group:'shock'}, flame:{...R, cost:7, cd:6, range:[0, 20], dmg:90, dot:[240, 12], kind:'magic', group:'shock'}, frost:{...I, cost:7, cd:6, range:[0, 20], dmg:180, slow:[.5, 8], kind:'magic', group:'shock'}, storm:{...P, cost:5, cd:8, dmg:290, foe:{dur:8, inNature:1.2}}, lava:{...R, cost:4, cd:8, dmg:190, weapon:1},
  bolt:{...N, cost:6, cast:2, range:[0, 32], dmg:330}, chain:{...N, cost:9, cd:6, cast:2, range:[0, 32], dmg:400, aoe:10, most:3}, whirlpoolbolt:{...N, cost:3, cd:14, range:[0, 32], dmg:330}, stormshield:{...N, me:1, cost:5, buff:{dur:60, orbs:3}, magic:1}, stripmagic:{...N, cost:6, range:[0, 30], strip:2}, ground:{...N, me:1, cost:4, cd:15, buff:{dur:8, ground:1}}, quakingtotem:{...N, me:1, cost:4, cd:12, tag:'earthTotem', buff:{dur:16, quakingtotem:1}, use:[]}, clingingearthtotem:{...N, me:1, cost:4, cd:15, tag:'earthTotem', buff:{dur:8}}, graspingearth:{...N, cost:4, cd:30, near:10, cc:['root', 5, 'root']},
  wave:{...N, me:1, cost:8, cast:1.5, heal:410}, mendingtide:{...N, me:1, cost:12, cast:2.5, heal:800}, healingcurrent:{...N, me:1, cost:8, cd:10, hot:[480, 9], magic:1}, naturehaste:{...N, me:1, cd:120, off:1, next:{instant:1}, buff:{dur:20}}, wolf:{...N, me:1, cost:5, cast:.8, buff:{dur:20, spd:1.4}, tag:'wolf', forms:1}, drawoutpoison:{...N, me:1, cost:5, cures:['poison', 'disease'], n:2}, furyseer:{...N, me:1, cd:120, off:1, buff:{dur:20, haste:1.3}}, commandlightning:{...N, me:1, cd:100, off:1, buff:{dur:15, castx:.72}, reset:['chain']}, burningtotem:{...R, me:1, cost:4, cd:20, tag:'fireTotem', buff:{dur:18}},
  // ---- mage
  icebolt:{...I, cost:6, cast:2.2, range:[0, 34], dmg:320, slow:[.4, 6], kind:'magic'}, iciclespear:{...I, cost:3, cd:8, range:[0, 32], dmg:110, held:3, group:'blast'}, cone:{...I, cost:7, cd:10, near:10, dmg:200, slow:[.5, 7], kind:'magic'}, ringfrost:{...I, cost:5, cd:24, near:10, dmg:50, cc:['root', 7, 'root'], kind:'magic', ice:1}, fireball:{...R, cost:8, cast:2.8, range:[0, 34], dmg:440, dot:[50, 6]}, fireburst:{...R, cost:6, cd:8, range:[0, 22], dmg:260, group:'blast'}, singe:{...R, cost:4, cast:1.4, range:[0, 32], dmg:215}, greatfireball:{...R, cost:11, cast:5, cd:6, range:[0, 36], dmg:760, dot:[140, 10]}, wavefire:{...R, cost:7, cd:35, near:10, dmg:270, slow:[.5, 6]},
  arcanedarts:{...X, cost:9, cast:3.5, chan:5, range:[0, 32], dmg:520}, arcanesurge:{...X, cost:7, cast:2.2, range:[0, 32], dmg:360}, arcanefury:{...X, cost:7, cd:12, cast:2.5, range:[0, 32], dmg:470}, turnsheep:{...X, cost:7, cast:1.5, range:[0, 30], cc:['turnsheep', 8, 'incap'], kind:'magic', need:'mortalform'}, counter:{...X, cost:4, cd:27, off:1, range:[0, 30], kick:7, cc:['silence', 3, 'silence']}, shortjump:{...X, me:1, cost:5, cd:15, use:['stun'], frees:['stun', 'root'], push:20, mage:1},
  barrier:{...I, me:1, cost:9, cd:30, abs:[500, 60], magic:1}, manaward:{...X, me:1, cost:6, cd:20, abs:[260, 20], magic:1}, encaseice:{...I, me:1, cd:300, frees:['root', 'slow'], cures:['magic', 'poison', 'disease', 'curse', 'bleed'], buff:{dur:8, immAll:1, frozen:1}, magic:0}, suddenwinter:{...I, me:1, cd:480, off:1, reset:['ringfrost', 'barrier', 'encaseice', 'cone', 'iciclespear']}, readymind:{...X, me:1, cd:120, off:1, next:{instant:1}, buff:{dur:20}}, arcanemight:{...X, me:1, cd:120, off:1, buff:{dur:15, outMagic:1.3}, magic:1}, ignition:{...R, me:1, cd:120, off:1, buff:{dur:12, crit:.35}}, drawmana:{...X, me:1, cd:300, cast:4, chan:4, mana:60}, liftcurse:{...X, me:1, cost:4, cures:['curse'], n:2}, wardfrost:{...I, me:1, cost:5, cd:30, abs:[300, 20], only:'frost', magic:1}, wardfire:{...R, me:1, cost:5, cd:30, abs:[300, 20], only:'fire', magic:1},
  // ---- warlock
  creepingrot:{...S, cost:6, range:[0, 32], dot:[330, 18], kind:'magic'}, cursetorment:{...S, cost:5, range:[0, 32], dot:[310, 20], kind:'curse', tag:'curse'}, curseweariness:{...S, cost:4, range:[0, 32], slow:[.3, 12], kind:'curse', tag:'curse'}, cursebabbling:{...S, cost:4, range:[0, 32], foe:{dur:20, castx:1.5}, kind:'curse', tag:'curse'}, cursefrailty:{...S, cost:4, range:[0, 32], foe:{dur:30, outPhys:.88}, kind:'curse', tag:'curse'}, saplife:{...S, cost:7, range:[0, 32], dot:[230, 20], leech:1, kind:'magic'}, setablaze:{...R, cost:7, cast:1.6, range:[0, 32], dmg:110, dot:[230, 15], kind:'magic'},
  shadow:{...S, cost:8, cast:2.4, range:[0, 32], dmg:380}, burn:{...S, cost:7, cd:15, range:[0, 22], dmg:290}, burstflame:{...R, cost:6, cd:10, range:[0, 32], dmg:330, need:'burning'}, burnash:{...R, cost:7, cast:2, range:[0, 32], dmg:340}, spiritflame:{...R, cost:8, cd:30, cast:3.5, range:[0, 32], dmg:640}, torture:{...S, cost:8, cd:12, cast:3, chan:4, range:[0, 28], dmg:420}, drain:{...S, cost:7, cast:3, chan:4, range:[0, 24], dmg:270, leech:1}, stealmana:{...S, cost:3, cast:3, chan:3, range:[0, 24], burn:24, gainburn:1},
  fear:{...S, cost:6, cast:1.5, range:[0, 24], cc:['fear', 7, 'fear'], kind:'magic'}, dreadfulhowl:{...S, cost:6, cd:40, cast:1.2, near:10, cc:['fear', 6, 'fear'], kind:'magic'}, gravecoil:{...S, cost:7, cd:90, range:[0, 24], dmg:200, leech:1, cc:['fear', 3, 'gravecoil'], kind:'magic'}, bloodmana:{...S, me:1, tap:[.08, 18]}, wardshadow:{...S, me:1, cost:5, cd:30, abs:[320, 30], only:'shadow', magic:1}, stone:{...S, me:1, off:1, cd:120, heal:480, once:1},
  sealmagic:{...S, cost:2, cd:24, off:1, range:[0, 32], kick:5, cc:['silence', 3, 'silence'], pet:'spellhound'}, eatmagic:{...S, cost:2, cd:10, off:1, me:1, cures:['magic'], n:1, healOn:120, use:[], pet:'spellhound'}, eatenemymagic:{...S, cost:2, cd:10, off:1, range:[0, 32], strip:1, pet:'spellhound', group:'eatmagic'}, beguile:{...S, cost:3, cast:1.5, cd:8, range:[0, 28], cc:['charm', 7, 'fear'], pet:'succubus', kind:'magic'}, offeringx:{...S, me:1, off:1, cd:120, abs:[650, 20], kills:1, pet:'voidguard'}, firedart:{...R, cost:2, cd:6, off:1, range:[0, 32], dmg:110, pet:'imp'}, sharedsoul:{...S, me:1, cost:5, off:1, cd:1, buff:{dur:600, inp:.75, out:1.03, link:1}, petOnly:1},
  // ---- druid
  catform:{...N, me:1, cost:10, pool:'mana', shift:'cat', use:['turnsheep'], frees:['turnsheep', 'root', 'slow']}, bearform:{...N, me:1, cost:10, pool:'mana', shift:'bear', use:['turnsheep'], frees:['turnsheep', 'root', 'slow']}, travel:{...N, me:1, cost:8, pool:'mana', shift:'travel', use:['turnsheep'], frees:['turnsheep', 'root', 'slow']}, owlform:{...N, me:1, cost:10, pool:'mana', shift:'owlform', use:['turnsheep'], frees:['turnsheep', 'root', 'slow']},
  prowl:{...P, me:1, cd:10, off:1, sneak:1, need:'calm', form:'cat'}, pounce:{...P, cost:45, dmg:40, cc:['stun', 3, 'stun'], dot:[120, 9], bleed:1, cp:1, need:'stealth', form:'cat'}, ravage:{...P, cost:55, dmg:540, cp:1, need:'stealthBehind', form:'cat'}, claw:{...P, cost:40, dmg:190, cp:1, form:'cat'}, rakingclaws:{...P, cost:36, dmg:60, dot:[210, 9], bleed:1, cp:1, form:'cat'}, tearapart:{...P, cost:54, dmg:340, cp:1, need:'behind', form:'cat'}, ripopen:{...P, cost:30, fin:3, dot:[130, 12], dotPer:85, bleed:1, form:'cat'}, bite:{...P, cost:33, fin:1, dmg:60, dmgPer:104, form:'cat'}, tigerhunger:{...P, me:1, cost:25, off:1, cd:8, buff:{dur:6, outPhys:1.15}, form:'cat'}, dash:{...P, me:1, cd:180, off:1, buff:{dur:12, spd:1.6}, form:'cat'},
  leap:{...P, cost:5, cd:15, off:1, range:[8, 25], leap:1, cc:['root', 4, 'root'], kick:4, form:'bear'}, dbash:{...P, cost:10, cd:50, cc:['stun', 4, 'stun'], form:'bear'}, maul:{...P, cost:15, dmg:240, form:'bear'}, raggedwound:{...P, cost:12, dmg:60, dot:[230, 12], bleed:1, form:'bear'}, feralbite:{...P, cost:20, cd:6, dmg:290, form:'bear'}, enrage:{...P, me:1, cd:50, off:1, gain:25, buff:{dur:8, inPhys:1.1}, form:'bear'}, furioushealing:{...P, me:1, cost:10, cd:120, hot:[700, 10], form:'bear'},
  natureanger:{...N, cost:6, cast:1.7, range:[0, 32], dmg:270, caster:1}, fallingstar:{...X, cost:9, cast:2.8, range:[0, 34], dmg:450, caster:1}, moonbeam:{...X, cost:7, range:[0, 32], dmg:110, dot:[220, 12], kind:'magic', caster:1}, swarm:{...N, cost:5, range:[0, 32], dot:[270, 12], foe:{dur:12, miss:.05}, kind:'magic', caster:1}, fairylight:{...N, cost:3, range:[0, 32], foe:{dur:40, inPhys:1.06, seen:1}, kind:'magic'}, roots:{...N, cost:6, cast:1.5, range:[0, 32], dot:[90, 8], cc:['root', 8, 'root'], kind:'magic', caster:1}, wintersleep:{...N, cost:5, cast:1.5, range:[0, 32], cc:['sleep', 8, 'sleep'], kind:'magic', need:'beast', petcc:8, caster:1}, thornygrasp:{...N, me:1, cost:5, cd:60, off:1, buff:{dur:30, thornygrasp:1}, magic:1, caster:1},
  slowbloom:{...N, me:1, cost:8, hot:[440, 12], magic:1, caster:1}, newgrowth:{...N, me:1, cost:10, cast:2, heal:330, hot:[260, 15], magic:1, caster:1}, mendingtouch:{...N, me:1, cost:13, cast:3, heal:900, caster:1}, rapidmending:{...N, me:1, cost:7, cd:15, heal:470, need:'hot', caster:1}, spreadingbloom:{...N, me:1, cost:10, cast:2.4, hot:[620, 8], magic:1, caster:1}, bark:{...N, me:1, cd:60, off:1, use:['stun', 'fear', 'incap', 'sleep'], buff:{dur:12, inp:.75}}, quickenspirit:{...N, me:1, cd:300, buff:{dur:12, mregen:4}, caster:1}, liftcursewild:{...N, me:1, cost:4, cures:['curse'], n:2, caster:1}, purgepoison:{...N, me:1, cost:4, cures:['poison'], n:9, caster:1},
  // ---- area spells, mostly for packs. aoe: radius round the target. near: radius round you. most: how many it can hit
  cleave:{...P, cost:20, cd:6, dmg:170, aoe:6, most:2}, volley:{...X, cost:12, cast:4, chan:4, range:[8, 38], dmg:300, aoe:8}, icestorm:{...I, cost:13, cast:5, chan:5, range:[0, 34], dmg:330, aoe:8, slow:[.4, 3]}, arcaneburst:{...X, cost:9, near:10, dmg:135}, pillarfire:{...R, cost:12, cast:2.5, range:[0, 32], dmg:240, dot:[120, 8], aoe:7}, firefromabove:{...R, cost:13, cast:5, chan:5, range:[0, 34], dmg:330, aoe:8}, swipe:{...P, cost:15, dmg:125, near:7, most:3, form:'bear'}, howlingstorm:{...N, cost:13, cast:5, chan:5, range:[0, 32], dmg:320, aoe:9, caster:1}, explodingtotem:{...R, cost:9, cd:12, near:10, dmg:230},
  // ---- creatures only
  mviciousbite:{...P, cd:9, dmg:150, dot:[90, 6], bleed:1, mob:1}, mgash:{...P, cd:10, dmg:130, slow:[.4, 4], mob:1}, mshadebolt:{...S, cast:2.4, cd:3, range:[0, 28], dmg:225, mob:1}, mheal:{...H, me:1, cast:2.5, cd:9, heal:320, mob:1, ally:1}, msnakevenom:{...N, cd:9, range:[0, 20], dot:[210, 10], kind:'poison', mob:1}, mweb:{...N, cd:18, range:[0, 22], cc:['root', 4, 'root'], mob:1}, mstun:{...P, cd:22, dmg:80, cc:['stun', 1.5, 'mob'], mob:1}, mcrush:{...P, cast:3, cd:13, range:[0, 5], pct:.45, castable:1, mob:1}, mwildfrenzy:{...P, me:1, cd:30, off:1, buff:{dur:10, haste:1.4}, mob:1}, mcurse:{...S, cd:16, range:[0, 25], foe:{dur:12, outPhys:.85, outMagic:.85}, kind:'curse', mob:1},
  // ---- racials
  refusefall:{...P, me:1, cd:120, off:1, race:'human', frees:['stun'], brk:1}, stoneskin:{...P, me:1, cd:120, off:1, race:'dwarf', cures:['poison', 'disease', 'bleed'], frees:['blind'], n:9, buff:{dur:8, inPhys:.9, immK:['poison', 'disease', 'bleed']}}, moonlight:{...X, me:1, cd:120, off:1, race:'elf', buff:{dur:15, crit:.1}}, shadeveil:{...P, me:1, cd:120, off:1, race:'elf', sneak:1, need:'calm'}, escape:{...P, me:1, cd:60, off:1, race:'gnome', frees:['root', 'slow'], brk:1, buff:{dur:3, imm:['root', 'slow']}}, brightidea:{...X, me:1, cd:120, off:1, race:'gnome', buff:{dur:8, out:1.1, costx:.9}}, glide:{...N, me:1, cd:90, off:1, race:'skyborne', push:14}, readley:{...X, me:1, cd:120, off:1, race:'skyhigh', hot:[200, 15], buff:{dur:15, mregen:1.5}}, eagleview:{...N, me:1, cd:120, off:1, race:'skywild', buff:{dur:15, spd:1.15}},
  bloodwrath:{...P, me:1, cd:120, off:1, race:'orc', buff:{dur:15, out:1.1}}, hexbreaker:{...S, me:1, cd:120, off:1, race:'orc', cures:['curse'], n:9, buff:{dur:8, inMagic:.95}}, breakfree:{...S, me:1, cd:120, off:1, race:'undead', frees:['fear', 'charm', 'sleep'], brk:1}, wartremor:{...P, cd:90, cast:.5, near:8, race:'horned', cc:['stun', 2, 'stun']}, battletrance:{...P, me:1, cd:180, off:1, race:'troll', buff:{dur:15, haste:1.1, castx:.9}}, rapidhealing:{...N, me:1, cd:180, race:'troll', cast:6, chan:6, healPct:.5},
  // ---- trinkets. Everyone also wears the warmedallion.
  warmedallion:{...P, me:1, cd:120, off:1, trinket:1, frees:[...HARD, 'root', 'slow', 'silence', 'disarm'], brk:1}, tidewatercharm:{...N, cd:300, off:1, trinket:1, range:[0, 30], cc:['stun', 3, 'stun']}, skull:{...S, me:1, cd:300, off:1, trinket:1, use:SOFT, frees:[...SOFT], buff:{dur:8, spd:1.5}, selfdmg:.1}, firemirror:{...R, me:1, cd:180, off:1, trinket:1, buff:{dur:5, refl:'fire'}}, frostmirror:{...I, me:1, cd:180, off:1, trinket:1, buff:{dur:5, refl:'frost'}}, shadowmirror:{...S, me:1, cd:180, off:1, trinket:1, buff:{dur:5, refl:'shadow'}}, cleverpocketwatch:{...X, me:1, cd:180, off:1, trinket:1, buff:{dur:10, spd:1.4}}, netlauncher:{...P, cd:180, trinket:1, range:[0, 25], cc:['root', 6, 'root']}, rockethelmx:{...P, cd:300, trinket:1, range:[8, 25], leap:1, cc:['stun', 4, 'stun'], selfdmg:.05}, warbrooch:{...X, me:1, cd:120, off:1, trinket:1, buff:{dur:15, out:1.1}},
  // ---- items. Combat potions share one two-minute cooldown, and bombs share another.
  heal:{...P, me:1, item:1, potion:1, off:1, heal:700}, manapot:{...X, me:1, item:1, potion:1, off:1, mana:45}, ragepot:{...P, me:1, item:1, potion:1, off:1, gain:45, only4:'warrior'}, unboundpotion:{...P, me:1, item:1, potion:1, off:1, buff:{dur:12, imm:['stun', 'root', 'slow']}}, potionloosening:{...P, me:1, item:1, potion:1, off:1, use:['stun'], frees:['stun', 'root', 'slow'], buff:{dur:5, imm:['stun', 'root', 'slow']}}, swift:{...P, me:1, item:1, potion:1, off:1, buff:{dur:12, spd:1.5}}, lip:{...H, me:1, item:1, potion:1, off:1, buff:{dur:6, immPhys:1}}, restore:{...H, me:1, item:1, potion:1, off:1, cures:['magic', 'curse', 'poison', 'disease'], n:9}, shadowpot:{...S, me:1, item:1, potion:1, off:1, abs:[650, 60], only:'shadow'}, frostpot:{...I, me:1, item:1, potion:1, off:1, abs:[650, 60], only:'frost'}, firepot:{...R, me:1, item:1, potion:1, off:1, abs:[650, 60], only:'fire'}, naturepot:{...N, me:1, item:1, potion:1, off:1, abs:[650, 60], only:'nature'},
  tea:{...N, me:1, item:1, off:1, gain:60, only4:'rogue'}, bandage:{...P, me:1, item:1, cast:6, chan:6, heal:800, fragile:1}, ironbomb:{...R, item:1, bomb:1, cd:60, windup:.8, thrown:4.5, range:[0, 28], dmg:150, cc:['stun', 3, 'stun']}, demolitioncharge:{...R, item:1, bomb:1, cd:60, near:10, dmg:420, selfdmg:.12}, dustmagic:{...N, item:1, cd:60, range:[0, 20], cc:['sleep', 8, 'trap']},
};
for (const k in A) { const a = A[k]; a.cost = a.cost || 0; a.cd = a.cd || 0; a.spell = !!a.castable || a.school !== 'physical' && !a.weapon && !a.item && !a.trinket && !a.race; if (a.near) a.range = [0, a.near]; if (!a.me && !a.range) a.range = [0, REACH]; if (a.frees) a.use = [...new Set([...(a.use || []), ...a.frees.filter(x => a.brk && HARD.includes(x))])]; }

// ---------------------------------------------------------------- classes, specs and races
// spec: [name, multipliers {hp, dmg, heal, armor (from weapons), ward (from spells)}, talents, abilities only this spec has]
const CLASS = {
  warrior:{hp:2850, gcd:1.5, res:'Rage', start:15, regen:0, swing:[2.6, 150], rage:16, shieldable:1, stances:1, base:['triumphantblow', 'charge', 'cutoff', 'hamstring', 'gash', 'breakarmor', 'valiantblow', 'heavyblow', 'overwhelm', 'finishoff', 'spinningblades', 'payback', 'shieldbutt', 'pommelstrike', 'disarm', 'shout', 'witheringshout', 'groundslam', 'warcry', 'cleave', 'berserkfury', 'boilingblood', 'raiseshield', 'ironbulwark', 'strikeback', 'abandon'],
    specs:[['Arms', {}, {betterhamstring:.15, cleanrage:1}, ['grievousstrike', 'impalingthrust']], ['Fury', {}, {ragefree:1}, ['bloodluststrike', 'deathoath', 'cripplinghowl', 'wildswings']], ['Protection', {}, {board:1}, ['shieldcrush', 'skullrattle', 'finalstand']]]},
  paladin:{hp:2650, gcd:1.5, res:'Mana', start:100, regen:1.1, swing:[2.8, 150], shieldable:1, base:['sigilvirtue', 'sigiljustice', 'judge', 'sacredstrike', 'hallowedground', 'banishevil', 'hammerreckoning', 'hammer', 'repelevil', 'sacredlight', 'gleamlight', 'healinghands', 'bubble', 'wardingblessing', 'freedom', 'purify'],
    specs:[['Holy', {}, {}, ['sacredjolt', 'vigillight', 'blessedfavor', 'knightbulwark']], ['Protection', {}, {board:1, firm:.8}, ['swiftverdict', 'sacredshield', 'knightbulwark']], ['Retribution', {}, {retributionedge:.03, brave:.7}, ['sigilauthority', 'swiftverdict', 'atonement']]]},
  hunter:{hp:2550, gcd:1.5, res:'Mana', start:100, regen:1.1, swing:[2.4, 85], shot:[2.4, 105], pet:[2, 40], ranged:1, base:['snakebitearrow', 'drainingarrow', 'arcane', 'multi', 'steadyshot', 'dazingshot', 'talonstrike', 'weaselbite', 'wing', 'trap', 'chillingtrap', 'firetrapx', 'flare', 'mark', 'frightenbeast', 'playdead', 'leapback', 'quickdraw', 'cheetahstride', 'volley'],
    specs:[['Beast Mastery', {}, {petdmg:1.5}, ['beastfury', 'menace', 'hawk']], ['Marksmanship', {}, {}, ['longshot', 'disorientingshot']], ['Survival', {}, {trapcd:.6}, ['disorientingshot', 'answeringblow', 'runningkick', 'parryingstance']]]},
  rogue:{hp:2600, gcd:1, res:'Energy', start:100, regen:11, swing:[1.7, 72], sneak:1, base:['sneak', 'lowblow', 'ambush', 'stranglewire', 'knockout', 'wickedstrike', 'backthrust', 'shiv', 'disembowel', 'deepbleed', 'slice', 'findgap', 'gutpunch', 'eyejab', 'blind', 'kick', 'sprint', 'sidestep', 'disappearx'],
    specs:[['Assassination', {}, {sealfate:1}, ['maim', 'iceveins', 'forethought']], ['Combat', {}, {}, ['racingpulse', 'stormblades', 'riposte']], ['Subtlety', {}, {sly:1}, ['openvein', 'phantomstrike', 'plannedkill', 'forethought', 'markedgrave']]]},
  priest:{hp:2500, gcd:1.5, res:'Mana', start:100, regen:1.3, swing:[2.5, 30], ranged:1, base:['mindcontrol', 'pain', 'raveningplague', 'mindspike', 'death', 'smite', 'sacredflame', 'searmana', 'wordwarding', 'restorex', 'flash', 'greatheal', 'scream', 'unravelenemy', 'unravelmagic', 'purgedisease', 'wardfear'],
    specs:[['Discipline', {}, {resolve:.85}, ['contrition', 'contritionheal', 'silence', 'surgepower', 'clearmind']], ['Holy', {}, {}, ['sacredburst', 'travelingprayer', 'lastprayer', 'clearmind']], ['Shadow', {}, {lightsout:.1}, ['mindlash', 'silence', 'leechingembrace', 'shadeform']]]},
  shaman:{hp:2600, gcd:1.5, res:'Mana', start:100, regen:1.2, swing:[2.6, 135], shieldable:1, base:['earth', 'flame', 'frost', 'bolt', 'chain', 'stormshield', 'stripmagic', 'ground', 'quakingtotem', 'clingingearthtotem', 'burningtotem', 'wave', 'mendingtide', 'wolf', 'drawoutpoison', 'naturehaste', 'explodingtotem'],
    specs:[['Elemental', {}, {overload:.3, ranged:1}, ['commandlightning']], ['Enhancement', {}, {galerage:.2}, ['storm', 'lava', 'whirlpoolbolt', 'furyseer']], ['Restoration', {}, {ranged:1}, ['healingcurrent', 'graspingearth', 'manatide']]]},
  mage:{hp:2350, gcd:1.5, res:'Mana', start:100, regen:1.2, swing:[2.5, 30], ranged:1, base:['icebolt', 'fireball', 'fireburst', 'singe', 'arcanedarts', 'ringfrost', 'cone', 'shortjump', 'turnsheep', 'counter', 'manaward', 'wardfrost', 'wardfire', 'liftcurse', 'drawmana', 'icestorm', 'arcaneburst'],
    specs:[['Arcane', {}, {}, ['arcanesurge', 'arcanefury', 'readymind', 'arcanemight']], ['Fire', {}, {impact:.1}, ['greatfireball', 'wavefire', 'ignition', 'pillarfire']], ['Frost', {}, {bittercold:.15, hexbreaker:.5}, ['iciclespear', 'barrier', 'encaseice', 'suddenwinter']]]},
  warlock:{hp:2700, gcd:1.5, res:'Mana', start:100, regen:1, swing:[2.5, 30], pet:[2, 34], ranged:1, demon:1, base:['creepingrot', 'cursetorment', 'cursebabbling', 'cursefrailty', 'setablaze', 'shadow', 'spiritflame', 'drain', 'stealmana', 'fear', 'dreadfulhowl', 'gravecoil', 'bloodmana', 'wardshadow', 'stone', 'sealmagic', 'eatmagic', 'eatenemymagic', 'beguile', 'offeringx', 'firedart', 'firefromabove'],
    specs:[['Affliction', {}, {duskfalls:.12}, ['saplife', 'torture', 'curseweariness']], ['Demonology', {}, {petdmg:1.3}, ['sharedsoul', 'saplife']], ['Destruction', {}, {eruption:.15}, ['burn', 'burstflame', 'burnash']]]},
  druid:{hp:2650, gcd:1.5, res:'Mana', start:100, regen:1.2, swing:[2.2, 90], sneak:1, shapes:1, base:['catform', 'bearform', 'travel', 'prowl', 'pounce', 'ravage', 'claw', 'rakingclaws', 'tearapart', 'ripopen', 'bite', 'tigerhunger', 'dash', 'leap', 'dbash', 'maul', 'enrage', 'furioushealing', 'natureanger', 'fallingstar', 'moonbeam', 'fairylight', 'roots', 'wintersleep', 'thornygrasp', 'slowbloom', 'newgrowth', 'mendingtouch', 'bark', 'quickenspirit', 'liftcursewild', 'purgepoison', 'swipe'],
    specs:[['Balance', {}, {ranged:1}, ['owlform', 'swarm', 'naturehaste', 'howlingstorm']], ['Feral', {}, {feral:1}, ['raggedwound', 'feralbite', 'naturehaste']], ['Restoration', {}, {ranged:1}, ['rapidmending', 'spreadingbloom', 'naturehaste']]]},
};
// tuned by tune.js: [health, damage, healing] for each spec
const TUNE = {warrior:[[0.92, 1.38, 0.92], [0.96, 1.49, 0.96], [0.83, 1.18, 0.83]], paladin:[[0.88, 1.3, 0.88], [0.85, 1.21, 0.85], [0.91, 1.35, 0.91]], hunter:[[0.9, 1.34, 0.9], [0.95, 1.46, 0.95], [0.95, 1.45, 0.95]], rogue:[[0.98, 1.54, 0.98], [0.98, 1.54, 0.98], [0.97, 1.51, 0.97]], priest:[[1.17, 2.08, 1.17], [1.09, 1.84, 1.09], [1.15, 2.01, 1.15]], shaman:[[1.14, 1.97, 1.14], [0.92, 1.38, 0.92], [1.19, 2.12, 1.19]], mage:[[1.12, 1.92, 1.12], [1.07, 1.78, 1.07], [1.21, 2.18, 1.21]], warlock:[[0.99, 1.57, 0.99], [0.87, 1.25, 0.87], [1.01, 1.63, 1.01]], druid:[[1.03, 1.68, 1.03], [1.02, 1.65, 1.02], [1.07, 1.77, 1.07]]};
// how hard creatures hit each spec, so that no spec is much safer in the open world. tuned by tune-packs.js
const HUNT = {warrior:[1.42, 1.48, 1.55], paladin:[1.7, 1.9, 1.5], hunter:[3.03, 3.26, 3.42], rogue:[1.22, 1.39, 1.46], priest:[1.92, 1.7, 1.51], shaman:[2.84, 1.51, 2.95], mage:[1.7, 1.31, 2.06], warlock:[1.35, 1.23, 1.56], druid:[1.38, 1.28, 1.42]};
// A spec that finds packs easy is hit harder, but never more than HARDEST times: past that its own blows count for less instead. Otherwise whoever wins by staying away dies in seconds once caught.
const HARDEST = 1.6, toll = f => Math.min(HARDEST, HUNT[f.cls][f.spec]), grit = f => Math.min(1, HARDEST / HUNT[f.cls][f.spec]);
const ARMOR = {warrior:.86, paladin:.86, hunter:.94, shaman:.94, rogue:1, druid:1, priest:1.06, mage:1.06, warlock:1.04, mob:1};
const RACE = {
  human:{c:'hunter mage paladin priest rogue warlock warrior', act:['refusefall'], crit:.01}, dwarf:{c:'hunter paladin priest rogue shaman warrior', act:['stoneskin'], hit:.01}, elf:{c:'druid hunter priest rogue warrior', act:['moonlight', 'shadeveil'], dodge:.01, spd:1.02}, gnome:{c:'mage priest rogue warlock warrior', act:['escape', 'brightidea']}, skyhigh:{c:'druid hunter mage rogue warrior', act:['readley', 'glide'], haste:1.02},
  orc:{c:'hunter mage rogue shaman warlock warrior', act:['bloodwrath', 'hexbreaker'], hardy:.8, petdmg:1.05}, undead:{c:'mage paladin priest rogue warlock warrior', act:['breakfree'], touch:1}, horned:{c:'druid hunter shaman warrior', act:['wartremor'], hp:1.05}, troll:{c:'hunter mage priest rogue shaman warlock warrior', act:['battletrance', 'rapidhealing'], hp:1.01}, skywild:{c:'druid hunter rogue shaman warrior', act:['eagleview', 'glide'], haste:1.02},
};
const HOME = {warrior:['orc', 0], paladin:['human', 2], hunter:['troll', 1], rogue:['undead', 2], priest:['undead', 2], shaman:['orc', 1], mage:['gnome', 2], warlock:['undead', 0], druid:['elf', 1]};
const ITEMS = Object.keys(A).filter(k => A[k].item), TRINKETS = Object.keys(A).filter(k => A[k].trinket);
for (const c in CLASS) { const C = CLASS[c]; C.kit = [...new Set([...C.base, ...C.specs.flatMap(s => s[3])])]; }
const abilities = (cls, spec) => [...CLASS[cls].base, ...CLASS[cls].specs[spec][3]];
const options = (cls, spec, race) => [...abilities(cls, spec), ...(RACE[race] ? RACE[race].act : []), ...TRINKETS, ...ITEMS.filter(k => !A[k].only4 || A[k].only4 === cls)];

// Class training is a property of the fighter, never of the editable plan.
// The combat sandbox and historical specs without a level use the full kit.
const training = Object.create(null);
for (const [level, names] of Object.entries({
  1:'counter charge valiantblow sacredstrike sigilvirtue arcane talonstrike wickedstrike smite bolt arcanesurge fireball icebolt shadow natureanger claw maul catform bearform',
  2:'gash judge snakebitearrow disembowel pain flame fireburst creepingrot moonbeam',
  3:'pommelstrike hammer dazingshot kick wordwarding earth fear roots',
  4:'hamstring sacredlight wing sneak flash wave ringfrost bloodmana newgrowth',
  5:'heavyblow gleamlight steadyshot lowblow mindspike stormshield arcanedarts setablaze rakingclaws dbash',
  6:'cutoff freedom mark sprint scream frost shortjump cursetorment leap',
  8:'overwhelm warcry sigiljustice multi gutpunch shiv restorex stripmagic singe wardshadow bite enrage',
  10:'fallingstar finishoff sacredjolt swiftverdict sigilauthority hawk longshot disorientingshot backthrust openvein mindlash sacredflame whirlpoolbolt chain iciclespear greatfireball arcanefury burnash saplife swarm ripopen mendingtouch',
  12:'payback shieldbutt purify trap sidestep slice silence unravelmagic burningtotem turnsheep drain sealmagic bark swipe',
  14:'breakarmor disarm hallowedground leapback ambush eyejab death greatheal ground manaward eatmagic firedart fairylight dash',
  16:'shout berserkfury hammerreckoning weaselbite chillingtrap knockout deepbleed unravelenemy clingingearthtotem cone beguile eatenemymagic travel prowl',
  18:'cleave raiseshield banishevil wardingblessing drainingarrow stranglewire contrition contritionheal purgedisease mendingtide liftcurse cursefrailty liftcursewild purgepoison',
  20:'spinningblades grievousstrike bloodluststrike shieldcrush sacredshield vigillight menace runningkick maim riposte markedgrave sacredburst raveningplague lava storm wavefire barrier readymind burn burstflame raggedwound feralbite rapidmending owlform',
  22:'searmana witheringshout repelevil flare firetrapx findgap blind wardfear quakingtotem drawoutpoison wardfrost wardfire cursebabbling stealmana wintersleep pounce',
  24:'triumphantblow groundslam healinghands frightenbeast cheetahstride disappearx travelingprayer mindcontrol wolf drawmana icestorm dreadfulhowl stone slowbloom ravage',
  26:'boilingblood impalingthrust cripplinghowl skullrattle atonement answeringblow plannedkill shadeform leechingembrace healingcurrent explodingtotem arcaneburst gravecoil thornygrasp tearapart',
  30:'ironbulwark strikeback bubble blessedfavor playdead quickdraw volley stormblades iceveins surgepower clearmind naturehaste graspingearth pillarfire encaseice spiritflame firefromabove offeringx tigerhunger furioushealing',
  35:'deathoath finalstand knightbulwark beastfury parryingstance racingpulse phantomstrike lastprayer commandlightning furyseer ignition arcanemight torture curseweariness sharedsoul quickenspirit spreadingbloom',
  40:'abandon wildswings forethought manatide suddenwinter howlingstorm'
})) for (const k of names.split(' ')) training[k] = +level;
const unlock = k => training[k] || 1;
const learned = (cls,spec,level) => abilities(cls,spec).filter(k=>unlock(k)<=level);
const starter = {warrior:'valiantblow',paladin:'sacredstrike',rogue:'wickedstrike',priest:'smite',
  shaman:'bolt',mage:'fireball',warlock:'shadow',druid:'natureanger'};
function trainedPlan(L,level){
  const ready=k=>unlock(k)<=level;
  const steps=list=>(list||[]).map(norm).filter(s=>ready(s.do));
  const loop=steps(L.loop);
  // A late-game plan may have only conditional attacks left at this level.
  // Keep a repeatable builder until the whole saved loop is learned.
  if(loop.length<L.loop.length){
    const basic=L.cls==='hunter'?['arcane','talonstrike']:
      L.feral?[L.feral==='bear'?'maul':'claw']:
      L.cls==='mage'?[['arcanesurge','fireball','icebolt'][L.spec]]:[starter[L.cls]];
    for(const k of basic)if(!loop.some(s=>s.do===k))loop.push({do:k});
  }
  return {loop,opener:steps(L.opener),react:steps(L.react),slots:L.slots.map(k=>ready(k)?k:null)};
}
const cooldowns = (F,f=F.a) => Object.fromEntries(Object.entries(f.cd)
  .filter(([,end])=>end>F.t).map(([k,end])=>[k,end-F.t]));

// ---------------------------------------------------------------- small helpers
const dist = (f, e) => hypot(e.x - f.x, e.z - f.z);
const wrap = a => atan2(sin(a), cos(a));
const bearing = (f, e) => atan2(e.x - f.x, e.z - f.z);                 // yaw 0 looks along +z
const facing = (f, e, arc) => Math.abs(wrap(bearing(f, e) - f.yaw)) < arc;  // arc is half the cone, in radians
const behind = (f, e) => !facing(e, f, 1.75);                               // f stands behind e
const norm = s => typeof s === 'string' ? {do:s} : s;
const rnd = F => { F.s = (Math.imul(F.s, 1664525) + 1013904223) >>> 0; return F.s / 4294967296; };
const hero = (F, f) => f === F.a || !!F.ally && f === F.ally;
const other = (F, f) => {
  if (f === F.a) return F.b; // warrior's focus, also used in older solo hunt saves
  if (!F.ally) return F.a;
  if (f === F.ally) return actor(F, f.focus) || F.b;
  return f.aim === 'p' ? F.ally : F.a;
};
const support = (F, f, a) => !!F.ally && f === F.ally && a?.me && a.spell && (a.heal || a.abs || a.hot);
const weakest = F => F.a.hp / F.a.max <= F.ally.hp / F.ally.max ? F.a : F.ally;
const aidRange = 30;
// Actor IDs live for the whole fight, including after death. F.b in a hunt is a
// movable focus, never a fallback for a missing ID. Players can only address hero seats, never a creature ID.
const actor = (F, id) => id === 'a' ? F.a : id === 'p' ? F.ally || null : F.foes ? F.foes.find(m => m.side === id) || null : id === 'b' ? F.b : null;
const at = (F, side) => side === 'a' || side === 'b' || side === 'p' ? actor(F, side) : null;
const accepts = (F, f, a, target) => {
  if (!a || !target) return false;
  if (a.ally) return !!f.mob && !!target.mob; // a player joining a hunt is not a creature ally
  if (support(F, f, a)) return hero(F, target);
  if (a.me) return target === f;
  return hero(F, f) !== hero(F, target);
};
const up = F => F.foes.filter(m => m.hp > 0);
const foesNear = (F, c, d) => F.foes.filter(m => m.hp > 0 && dist(c, m) <= d);
const say = (F, f, k, x) => F.log.push({t:Math.round(F.t * 100) / 100, who:hero(F, f) ? f.side : 'b', k, ...x, ...(F.foes && !hero(F, f) ? {id:f.side} : {})});
// auras: f.au[id] = {id, end, of, bad, kind (unravelenemy type), m (modifiers), cc, dot/hot, abs, src}
const mul = (f, k) => { let v = 1; for (const i in f.au) { const m = f.au[i].m; if (m && m[k] !== undefined) v *= m[k]; } return v; };
const add = (f, k) => { let v = 0; for (const i in f.au) { const m = f.au[i].m; if (m && m[k]) v += m[k]; } return v; };
const flag = (f, k) => { for (const i in f.au) if (f.au[i].m && f.au[i].m[k]) return f.au[i]; return null; };
const ccs = f => { const o = []; for (const i in f.au) if (f.au[i].cc) o.push(f.au[i]); return o; };
const hard = f => { let b = null; for (const i in f.au) { const a = f.au[i]; if (a.cc && HARD.includes(a.cc) && (!b || a.end > b.end)) b = a; } return b; };
const soft = f => { for (const i in f.au) if (f.au[i].brk) return f.au[i]; return null; };
const has = (f, kind) => { for (const i in f.au) if (f.au[i].cc === kind) return f.au[i]; return null; };
const slowed = f => { let v = 0; for (const i in f.au) if (f.au[i].slow > v) v = f.au[i].slow; return v; };
const immune = (f, a, kind) => { if (flag(f, 'immAll')) return true; if (a && !a.spell && flag(f, 'immPhys')) return true; for (const i in f.au) { const m = f.au[i].m; if (m && kind && m.imm && m.imm.includes(kind)) return true; } if (kind === 'turnsheep' && (f.form && f.C.shapes || f.au.wolf)) return true; return false; };
// the old plain fields, kept because the screen and the server read them
const sync = (F, f) => { const h = hard(f), r = has(f, 'root'); f.stun = h ? h.end : 0; f.root = r ? r.end : 0; f.slowBy = slowed(f); f.slow = 0; if (f.slowBy) for (const i in f.au) if (f.au[i].slow) f.slow = Math.max(f.slow, f.au[i].end); f.shield = 0; for (const i in f.au) if (f.au[i].abs) f.shield += f.au[i].abs; };
const lose = (F, f, id, why) => { const a = f.au[id]; if (!a) return; delete f.au[id]; if (a.cc) { say(F, f, 'ccEnd', {kind:a.cc, ab:id, why}); if (HARD.includes(a.cc) && !hard(f)) say(F, f, 'stunEnd', {}); } else say(F, f, 'auraEnd', {ab:id, why}); if (id === 'wolf') f.au.wolf = undefined, delete f.au.wolf; sync(F, f); };

// ---------------------------------------------------------------- setting up
const make = (cls, o = {}) => {
  const C = CLASS[cls], L = upgrade(o.rotation && o.rotation.v ? o.rotation : defaults(cls, o.spec, o.race)); const spec = L.spec, race = RACE[L.race], T = {...C.specs[spec][2]}, U = TUNE[cls][spec], p = o.power || 1;
  const max = Math.round(o.max || C.hp * U[0] * (race.hp || 1) * (1 + (p - 1) * .8)), bag = {...(o.bag || L.bag)}, kit = [...new Set([...learned(cls, spec, o.level ?? 41), ...race.act, 'warmedallion', ...(L.trinket ? [L.trinket] : []), ...Object.keys(bag).filter(k => own(A, k) && A[k].item)])];
  const f = {cls, spec, tal:o.tal || {}, shieldEquipped:o.shield, weapon:o.weapon, race:L.race, R:race, T, U, n:o.n || cls, level:o.level || 41, C, p, max, hp:Math.round(max * (o.hp || 1)), res:o.res === undefined ? C.start : Math.round(100 * o.res), mana:o.res === undefined || !C.shapes ? 100 : Math.round(100 * o.res), energy:100, rage:0, resName:C.res, cp:0, kit, bag, ...trainedPlan(L,o.level ?? 41), petKind:C.demon ? L.pet || PET[spec] : C.pet && !o.tal?.n_5104 ? L.pet || 'wolf' : null, petOff:0,
    open:0, ptr:0, manualOnly:!!o.manualOnly, ctl:o.ctl || 'away', skill:own(SKILL, o.skill) ? o.skill : 'away', touched:-99, ranged:!!(C.ranged || T.ranged), form:C.stances ? 'battle' : T.lightsout && kit.includes('shadeform') ? 'shadow' : null, board:C.shieldable && o.shield != null ? !!o.shield : !!T.board,
    x:0, z:0, yaw:0, mx:0, mz:0, push:null, hold:false, guard:false, block:100, stealth:!!(C.sneak && o.ambush && kit.includes(cls==='rogue'?'sneak':'prowl')), comb:-99, au:{}, dr:{}, lock:{}, win:{}, next:null, gcd:0, gcdLen:C.gcd, cd:{}, cast:null, wind:null, want:null,
    stun:0, root:0, slow:0, slowBy:0, shield:0, swing:0, shot:0, pet:1, still:0, flow:0, flee:false, brain:{}, arm:null};
  const preset = KITS[cls][spec];
  f.suggested = !L.react?.length && JSON.stringify([L.opener,L.loop]) === JSON.stringify([preset.o,preset.l]);
  if (o.cd) for (const [k, value] of Object.entries(o.cd))
    if (Number.isFinite(value) && value > 0 && (own(A, k) || ['potion','bomb','forbear','touch','petGuard'].includes(k) || CLASS[cls].kit.some(id => A[id].group === k))) f.cd[k] = value;
  if (cls === 'warrior') {
    f.keepRage = 25 + (f.tal.n_4997 || 0) * 5;
    f.sweeps = f.tal.n_5004 ? 5 : 0;
  }
  if (cls === 'rogue') f.poison = L.poison || 'quick';
  if (cls === 'hunter' && o.tal?.n_5104) T.lone = 15;
  if (C.demon) {
    T.summon = o.tal?.n_5329 ? 1 : 60 - 2 * (o.tal?.n_5327 || 0);
    f.pet = o.tal?.n_5329 ? .1 : 1 - .3 * (o.tal?.n_5327 || 0);
  }
  if (cls === 'druid') { if (T.feral && L.feral === 'bear') { T.bear = true; f.form = 'bear'; f.res = 15; f.stealth = false; } else if (T.feral || f.stealth) { f.form = 'cat'; f.res = f.energy; } else if (kit.includes('owlform')) f.form = 'owlform'; } pool(f); return f;
};
const pool = f => { if (f.C.shapes) f.resName = f.form === 'cat' ? 'Energy' : f.form === 'bear' ? 'Rage' : 'Mana'; f.gcdLen = f.resName === 'Energy' ? 1 : 1.5; };
const bank = f => { if (f.C.shapes) f[f.resName.toLowerCase()] = f.res; };
// A deck encounter uses the same abilities, charges, control effects and
// combat clock. Inputs and replay positions stay relative to the hull.
const deckLimit = (deck,f) => {
  const {x,z}=deck.bounds;
  f.x=Math.max(-x,Math.min(x,f.x*.9144));
  f.z=Math.max(-z,Math.min(z,f.z*.9144));
  if(deck.leg.kind==='boat'){
    const d=hypot(f.x,f.z-2.42);
    if(d<.36){
      f.x=d?f.x*.36/d:.36;
      f.z=2.42+(d?(f.z-2.42)*.36/d:0);
    }
  }
  f.x/=.9144;f.z/=.9144;
};
const start = (a, b, seed = 1, deck) => {
  for (const f of [a,b]) f.soloField = f.fieldHealer = false;
  a.side = 'a'; b.side = 'b'; const F = {t:0, a, b, s:Math.imul(seed ^ 0x5bd1e995, 2654435761) >>> 0 || 1, log:[], used:{a:{}, b:{}}, over:null, how:null};
  const d = a.stealth || b.stealth ? 3 : 25; a.z = -d / 2; b.z = d / 2; b.yaw = PI;
  if (b.stealth) { b.z = a.z - 3; b.yaw = 0; } else if (a.stealth) { a.z = b.z + 3; a.yaw = PI; }  // an ambusher starts behind you
  if(deck){
    F.deck=deck;
    for(const f of [a,b]){
      const p=deck[f.side];
      f.x=p.x/.9144;f.z=p.z/.9144;f.yaw=p.yaw;
    }
    if(dist(a,b)<.1){
      b.x+=b.x>0?-BODY:BODY;
      deckLimit(deck,b);
    }
  }
  return F;
};

// ---------------------------------------------------------------- damage, healing, crowd control
const stopCast = (F, f, why) => { if ((why === 'cancel' || why === 'moved') && f.cast && !f.cast.chan) f.gcd = Math.min(f.gcd, F.t + .3); if (f.cast) { say(F, f, 'castStop', {ab:f.cast.k, why}); f.cast = null; } if (f.wind) { say(F, f, 'windStop', {ab:f.wind.k, why}); f.wind = null; } };
const reveal = (F, f) => { if (f.stealth) { f.stealth = false; if (F.foes && f.cue) { say(F, f, 'ambush', {cue:f.cue, n:f.n, type:'player'}); f.cue = null; } say(F, f, 'stealthOut', {}); } };
const fight = (F, f, e) => { f.comb = e.comb = F.t; };
const mend = (F, f, amt, ab, source = f) => { if (F.ally && f.hp <= 0) return 0; let v = amt * source.U[2]; if (f.hp < f.max * .25 && rankOf(f,'n_5198')) v *= 1.15; for (const i in f.au) if (f.au[i].wound) { v *= f.au[i].wound; break; } v = Math.round(Math.min(f.max - f.hp, v)); if (v > 0) {
    f.hp += v;
    if (F.ally && hero(F, source)) for (const m of up(F)) m.threat[source.side] += v * .45;
    say(F, f, 'heal', {ab, amt:v, hp:f.hp, ...(F.ally && {by:source.side, on:f.side})});
  } return v; };
const aura = (F, f, id, o) => { const tag = o.tag; if (tag) for (const i in f.au) if (f.au[i].tag === tag && f.au[i].by === o.by && i !== id) lose(F, f, i, 'replaced'); f.au[id] = {id, end:F.t + o.dur, of:o.dur, ...o}; say(F, f, 'aura', {ab:id, sec:o.dur, bad:!!o.bad}); sync(F, f); };
const cc = (F, f, e, k, kind, sec, cat) => {
  const a = A[k] || {}; if (immune(e, a, kind) || kind === 'fear' && spendWard(F, e)) { say(F, e, 'resist', {ab:k, kind}); return false; }
  const h = e.dr[cat] && F.t - e.dr[cat].at < DR ? e.dr[cat].n : 0; let s = sec * [1, .5, .25, 0][Math.min(3, h)]; // each group diminishes on its own
  if (kind === 'stun') s *= (e.R.hardy || 1) * Math.min(e.T.firm || 1, 1 - .1 * rankOf(e,'n_5064')); if (kind === 'fear') s *= Math.min(e.T.brave || 1, 1 - .15 * rankOf(e,'n_5073')); if (['stun', 'fear', 'silence'].includes(kind)) s *= e.T.resolve || 1;
  if (s <= 0) { say(F, e, 'resist', {ab:k, kind, why:'dr'}); return false; } e.dr[cat] = {n:h + 1, at:F.t + s};
  const H = HARD.includes(kind); if (H) stopCast(F, e, 'stunned'); else if (kind === 'silence' && e.cast && A[e.cast.k].spell) stopCast(F, e, 'silenced');
  if (H) for (const i in e.au) if (e.au[i].m && e.au[i].m.dazed) lose(F, e, i, 'hit');
  aura(F, e, k, {dur:s, bad:1, cc:kind, kind:a.kind || null, brk:SOFT.includes(kind), by:f.side, ice:a.ice, dir:kind === 'fear' ? rnd(F) * 6.283 : 0});
  if (kind === 'root' && f.T.hexbreaker) delete f.cd.blast;
  if (H) reveal(F, e); say(F, e, 'cc', {kind, ab:k, sec:s}); if (H) say(F, e, 'stun', {sec:s, kind}); return true;
};
const spendWard = (F, e) => { const w = flag(e, 'ward'); if (w) lose(F, e, w.id, 'used'); return !!w; };
const spellStack = (F, f, target, id, cap) => aura(F, target, id, {
  dur:15, by:f.side, bad:f !== target, kind:'magic', n:Math.min(cap, (target.au[id]?.n || 0) + 1),
});
const hurt = (F, f, e, amt, k, o = {}) => { // returns damage done, or -1 if it never landed
  if (f.flee && !f.mob) return -1; // whoever drops their bag and runs can't win by it
  const a = A[k] || {}, phys = !(o.school || a.school) || (o.school || a.school) === 'physical', sch = o.school || a.school || 'physical', direct = o.direct !== false;
  if (flag(e, 'immAll') || phys && flag(e, 'immPhys')) { if (direct) say(F, f, 'miss', {ab:k, why:'immune'}); return -1; }
  if (direct && !hard(e)) {
    if (rnd(F) < .04 - (f.R.hit || 0) + add(f, 'miss')) { say(F, f, 'miss', {ab:k, why:'miss'}); return -1; }
    if (phys && !o.sure) { const front = !behind(f, e);
      if (rnd(F) < .05 + (e.R.dodge || 0) + add(e, 'dodge') && (front || add(e, 'dodge'))) { f.win.dodged = F.t + 5; e.win.dodgedMe = F.t + 5; say(F, f, 'miss', {ab:k, why:'dodge'}); return -1; }
      if (front && !o.shot && (!e.ranged || e.C.shot) && !has(e, 'disarm') && rnd(F) < .05 + add(e, 'parry')) { e.win.parried = F.t + 5; say(F, f, 'miss', {ab:k, why:'parry'}); return -1; }
    }
  }
  const cold = f.T.hexbreaker && !phys && e.au && ccs(e).some(x => x.ice || x.cc === 'root' && x.by === f.side), sure = f.next && f.next.crit && f.next.by !== 'blessedfavor' && direct && !o.swing;
  const crit = direct && (sure || rnd(F) < .12 + (k === 'pillarfire' ? .05 * rankOf(f,'n_5279') : 0) + (f.R.crit || 0) + add(f, 'crit') + (cold ? f.T.hexbreaker : 0));
  let d = amt * f.p * f.U[1] * mul(f, 'out') * mul(e, 'inp') * (phys ? mul(f, 'outPhys') * mul(e, 'inPhys') * ARMOR[e.cls] : mul(f, 'outMagic') * mul(e, 'inMagic')) * (sch === 'nature' ? mul(e, 'inNature') : 1) * (o.shot ? mul(e, 'inShot') : 1) * (crit ? phys ? 1.8 : 1.6 : 1) * (direct ? .92 + rnd(F) * .16 : 1);
  if (f.soloField && e.mob) {
    if (f.fieldHealer && f.cls !== 'paladin') d *= 1.12;
    if (f.cls === 'hunter' && (o.shot || k === 'arcane')) d *= 1.12;
    if (k === 'wing') d *= 2;
    if (f.cls === 'warlock' && f.spec === 1 && k === 'pet') d *= 1.45;
    if (f.cls === 'warlock' && f.spec === 2 && ['setablaze','burstflame'].includes(k)) d *= .68;
    if (k === 'sigilauthority') d *= .7;
  }
  if (sch === 'shadow' && e.au.shadowweave && e.au.shadowweave.by === f.side) d *= 1 + .03 * e.au.shadowweave.n;
  if (sch === 'fire' && e.au.singe && e.au.singe.by === f.side) d *= 1 + .03 * e.au.singe.n;
  if (k === 'arcanefury' || k === 'arcanedarts') d *= 1 + .12 * (f.au.arcanecharge?.n || 0);
  if (k === 'whirlpoolbolt') d *= 1 + .1 * (f.au.whirlpool?.n || 0);
  if (k === 'explodingtotem') d *= 1 + .1 * rankOf(f, 'n_5224');
  if (k === 'cone') d *= 1 + .35 * rankOf(f,'n_5299') / 3;
  if (phys && e.au.breakarmor) d *= 1 + .04 * e.au.breakarmor.n; if (e.form === 'bear') d *= phys ? .62 : .85; if (e.form === 'owlform' && phys) d *= .72; if (e.form === 'shadow' && phys) d *= .85; if (e.board) d *= phys ? .8 : .92; if (f.form === 'shadow' && sch === 'shadow') d *= 1.1; if (f.form === 'owlform' && !phys) d *= 1.08; if (e.form === 'defensive') d *= .92; if (f.form === 'defensive') d *= .92;
  if (f.T.lone) d *= 1 + f.T.lone / 100;
  if (a.pet) d *= demonPower(f, a);
  // Absorb melee pressure inside the minimum shot range. Lone Wolf loses both pet attacks and interception.
  if (e.soloField && f.mob && e.cls === 'hunter' && ((e.petKind && e.petOff <= F.t) || e.T.lone) &&
      phys && dist(f,e) <= REACH) d *= e.T.lone ? .7 : .85;
  if (e.petKind === 'bear' && e.petOff <= F.t && phys) d *= .92;
  if (f.mob && !e.mob) d *= toll(e); else if (e.mob && !f.mob) d *= grit(f);
  if (k === 'maim' && Object.values(e.au).some(x => x.kind === 'poison' && x.by === f.side && x.coating)) d *= 1.5;
  if (k === 'deepbleed' && e.au.openvein?.by === f.side) d *= 1.3;
  if (k === 'judge' || k === 'swiftverdict') {
    const seal = activeSigil(f);
    if (seal) d *= 1 + (seal.id === 'sigilauthority' ? .35 : .2) + .1 * (seal.n || 0);
  }
  if (k === 'markedgrave' && !direct) d = amt;
  if (k === 'embers') d = amt; // based on final damage, already scaled
  if (sure) f.next = null, lose(F, f, 'iceveins', 'used'), lose(F, f, 'blessedfavor', 'used'), lose(F, f, 'clearmind', 'used');
  let blocked = false; const bl = add(e, 'block') + (e.board ? .08 : 0); if (direct && phys && !o.shot && bl && !hard(e) && facing(e, f, 1.6) && rnd(F) < bl) { d *= .4; blocked = true; e.win.guarded = F.t + 5; say(F, e, 'block', {ab:k}); }
  for (const i in e.au) { const s = e.au[i]; if (s.abs && d > 0 && (!s.only || s.only === sch)) { const x = Math.min(s.abs, d); s.abs -= x; d -= x; if (s.abs <= .5) { lose(F, e, i, 'broken'); say(F, e, 'shieldBroke', {ab:i}); } } }
  d = Math.round(d); e.hp = Math.max(0, e.hp - d); fight(F, f, e); if (F.ally && e.threat && hero(F, f)) e.threat[f.side] += d * (f === F.a ? 2 : 1); if (F.foes && hero(F, e) && d) { e.lastHit = f.side; if (direct && phys && f.mob && behind(f, e) && (e.mx || e.mz || e.flee) && rnd(F) < .4 && !immune(e, null, 'slow')) aura(F, e, 'daze', {dur:3, bad:1, slow:.5}); } if (direct) { reveal(F, e); if (!a.quiet) reveal(F, f); }
  if (e.C.stances || e.form === 'bear') e.res = Math.min(100, e.res + d / 90);
  if (d || direct) for (const i of Object.keys(e.au)) { const x = e.au[i]; if (!x) continue; if (x.brk && !(x.by === f.side && x.id === k)) lose(F, e, i, 'hit'); else if (x.cc === 'fear' && x.id !== 'gravecoil' && rnd(F) < (direct ? .22 : .06)) lose(F, e, i, 'hit'); else if (x.cc === 'root' && x.id !== k && rnd(F) < (direct ? cold ? .5 : .22 : .05)) lose(F, e, i, 'hit'); else if (x.m && x.m.dazed && direct) { lose(F, e, i, 'hit'); aura(F, e, 'daze', {dur:3, bad:1, slow:.5}); } }
  if (e.cast && direct && d) { const b = A[e.cast.k]; if (b.fragile || e.cast.k === 'rapidhealing') stopCast(F, e, 'hit'); else if (b.spell && !e.cast.pushed) { e.cast.pushed = 1; if (!e.cast.chan) e.cast.end += .3 * (1 - .1 * rankOf(e,'n_5172') - .05 * rankOf(e,'n_5247') - .1 * rankOf(e,'n_5384')); } }
  if (blocked) {
    if (e.cls === 'warrior') e.res = Math.min(100, e.res + 5 + (e.tal.n_5023 || 0));
    if (e.cls === 'paladin') {
      e.res = Math.min(100, e.res + 2 * (e.tal.n_5023 || 0));
      if (e.au.sacredshield) hurt(F, e, f, A.sacredshield.buff.onBlock, 'sacredshield', {direct:false, school:'holy'});
    }
  }
  const md = flag(e, 'mend'); if (md && direct && d) { const m = md.m.mend; mend(F, e, m[0], 'travelingprayer'); if (--md.left <= 0) lose(F, e, md.id, 'used'); }
  if (direct && phys && !o.shot) { const th = add(e, 'thorns'); if (th && !o.thorn) hurt(F, e, f, th, 'thorns', {direct:false, thorn:1}); const orb = flag(e, 'orbs'); if (orb && !o.thorn && !(orb.wait > F.t)) { orb.wait = F.t + 2; hurt(F, e, f, 75, 'stormshield', {direct:false, thorn:1}); if (--orb.left <= 0) lose(F, e, orb.id, 'used'); } const g = flag(e, 'thornygrasp'); if (g && rnd(F) < .35) { lose(F, e, g.id, 'used'); cc(F, e, f, 'roots', 'root', 6, 'root'); } }
  if (direct && d) {
    if (k === 'arcanesurge') spellStack(F, f, f, 'arcanecharge', 4);
    if (k === 'arcanefury') lose(F, f, 'arcanecharge', 'used');
    if (k === 'singe' && f.T.impact) spellStack(F, f, e, 'singe', 5);
    if (f.T.lightsout && sch === 'shadow') spellStack(F, f, e, 'shadowweave', 5);
    if (f.T.galerage && ['swing', 'storm', 'lava', 'galerage'].includes(k)) spellStack(F, f, f, 'whirlpool', 5);
    if (k === 'whirlpoolbolt') lose(F, f, 'whirlpool', 'used');
    if (crit && f.T.impact && sch === 'fire') {
      const previous = e.au.embers?.dot;
      aura(F, e, 'embers', {dur:4, bad:1, by:f.side, kind:'magic', dot:{tick:F.t + 1, per:(d * .4 + (previous ? previous.per * previous.left : 0)) / 4, left:4}});
    }
  }
  const v = flag(e, 'vamp'); if (v && v.by === f.side && sch === 'shadow' && d) mend(F, f, d * v.m.vamp, 'leechingembrace');
  if (f.R.touch && direct && d && F.t > (f.cd.touch || 0) && !soft(e) && !has(e, 'root')) { f.cd.touch = F.t + 15; hurt(F, f, e, 60, 'touch', {direct:false, school:'shadow'}); mend(F, f, 60, 'touch'); }
  if (crit && k === 'sacredjolt') aura(F, f, 'lightwithin', {dur:10});
  if (crit && f.T.retributionedge) { const q = f.au.retributionedge, n = Math.min(5, (q ? q.n : 0) + 1); f.au.retributionedge = {id:'retributionedge', end:F.t + 20, of:20, n, m:{out:1 + f.T.retributionedge * n}}; } if (crit && f.T.sealfate && a.cp && f.cp < 5) f.cp++;
  if (!e.hp && f.cls === 'warrior') f.win.kill = F.t + 15;
  if (e.au.markedgrave?.by === f.side && k !== 'markedgrave') e.au.markedgrave.stored += d * .35;
  if (direct && phys && !o.shot && !a.item && !a.race && !a.trinket && !o.thorn && (f.cls === 'rogue' || f.cls === 'warrior' || f.cls === 'paladin')) martialHit(F, f, e, k, amt, crit);
  say(F, f, 'hit', {ab:k, dmg:d, crit, blocked, hp:e.hp, ...(F.foes && (F.ally || f === F.a) ? {on:e.side} : {})}); return d;
};

// ---------------------------------------------------------------- can I press this?
const needs = {
  mind:(F, f, e) => e.mob ? e.kind === 'humanoid' && !e.elite : !(e.C.shapes && e.form || e.au.wolf),
  kill:(F, f) => f.win.kill > F.t, stealth:(F, f) => f.stealth, stealthBehind:(F, f, e) => f.stealth && behind(f, e), behind:(F, f, e) => behind(f, e), front:(F, f, e) => facing(e, f, 1.75), foeBelow:(F, f, e, a) => e.hp / e.max <= a.below, dodged:(F, f) => f.win.dodged > F.t, dodgedMe:(F, f) => f.win.dodgedMe > F.t, parried:(F, f) => f.win.parried > F.t, guarded:(F, f) => f.win.guarded > F.t,
  calm:(F, f) => !f.stealth && F.t - f.comb > CALM, knockout:(F, f, e) => f.stealth && F.t - e.comb > CALM && (!e.mob || e.kind === 'humanoid'), fresh:(F, f) => F.t - f.comb > CALM || f.comb < 0, undead:(F, f, e) => e.race === 'undead' || e.kind === 'undead' || e.kind === 'demon' || !!e.C.demon, evil:(F, f, e) => e.mob ? e.kind === 'undead' || e.kind === 'demon' : !!e.C.demon && e.petOff <= F.t, beast:(F, f, e) => e.kind === 'beast' || e.cls === 'hunter' && e.petKind && e.petOff <= F.t || !!(e.C.shapes && ['cat', 'bear', 'travel'].includes(e.form)), mortalform:(F, f, e) => e.mob ? ['humanoid', 'beast'].includes(e.kind) : !(e.C.shapes && e.form), burning:(F, f, e) => !!e.au.setablaze, hot:(F, f) => !!(f.au.slowbloom || f.au.newgrowth),
};
// Ranks are copied from the character by the host. A replay made before
// training was recorded still has its built-in specialization passives.
const rankOf = (f, id) => f.tal?.[id] || 0;
const demonPower = (f, a) => a.pet ? 1 + .1 * rankOf(f, {imp:'n_5319', voidguard:'n_5323', succubus:'n_5326', spellhound:'n_5331'}[a.pet]) : 1;
const shiftCost = f => 1 - .1 * rankOf(f,'n_5383');
const cost = (f, a) => {
  if (f.next?.free && a.spell) return 0;
  let value = a.cost;
  if (a.tag?.endsWith('Totem') || a === A.ground || a === A.explodingtotem) value *= 1 - .05 * rankOf(f, 'n_5248');
  if (a.shift && f.C.shapes) value *= shiftCost(f);
  if (a === A.bite) value -= 8 * rankOf(f,'n_5372');
  if (a === A.groundslam) value -= 2 * rankOf(f,'n_5027');
  if (a === A.breakarmor) value -= rankOf(f,'n_5032');
  if (a === A.cripplinghowl) value -= 5 * rankOf(f,'n_5013');
  if (a === A.findgap) value -= 5 * rankOf(f,'n_5131');
  if (a.need === 'stealth' || a.need === 'stealthBehind') value -= 2 * rankOf(f,'n_5155');
  if (a === A.lowblow || a === A.stranglewire) value -= 10 * rankOf(f,'n_5157');
  if (a === A.knockout || a === A.blind) value *= 1 - .25 * rankOf(f,'n_5160');
  return Math.max(0,value) * mul(f,'costx');
};
const recovery = (f, k, a) => {
  if (f.soloField && k === 'talonstrike') return 3;
  if (k === 'disappearx' || k === 'blind') return a.cd - Math.max(f.T.sly ? 90 : 0,45 * rankOf(f,'n_5164'));
  if (k === 'freedom' || k === 'wardingblessing') return a.cd * (1 - .1 * rankOf(f,'n_5058'));
  if (k === 'disarm') return a.cd - 20 * rankOf(f,'n_5030') / 3;
  return a.cd * (a.group === 'trap' && f.T.trapcd || 1);
};
const CAST_LEEWAY = 4; // extra yards allowed when a non-channelled cast lands
const reachOf = (f,a) => {
  const base = a.range?.[1] ?? REACH;
  if (a.near || !a.spell) return base;
  if (a.school === 'holy') return base * (1 + .1 * rankOf(f,'n_5193'));
  if (a.school === 'arcane') return base + 3 * rankOf(f,'n_5265');
  return base;
};
// Use exactly the same passive income for a preview and a simulation step.
// Rage from a future hit, procs and incoming heals are never guaranteed.
const income = f => (f.C.shapes ? {Mana:1.2, Energy:11, Rage:0}[f.resName] : f.C.regen)
  * mul(f, 'regen') * (f.resName === 'Mana' ? mul(f, 'mregen') * (f.fieldHealer ? 1.35 : 1) : 1);
const why = (F, f, k, soon, on, horizon = null) => { // horizon is only used for Attack planning
  const a = own(A, k) && A[k]; if (!a || !f.kit.includes(k)) return 'unknown';
  if (on != null && (actor(F, on.side) !== on || on.hp <= 0 || !accepts(F, f, a, on))) return 'target';
  if (support(F, f, a)) {
    const recipient = on || weakest(F);
    if (recipient.hp <= 0) return 'target';
    if (dist(f, recipient) > aidRange) return 'range';
  }
  const e = on && !a.me ? on : other(F, f);
  if (a.item && !(f.bag[k] > 0) || a.once && f.used1) return 'none';
  // Eight 50 ms ticks can sum to 0.39999999999999997. Use the same
  // tolerance for preview and payment on the last legal input tick.
  const until=F.t+(horizon ?? 0)+1e-8;
  const deadline=soon ? F.t+QUEUE : until;
  if (f.cd[a.group || k] > deadline || f.cd[k] > deadline ||
      a.potion && f.cd.potion > until || a.bomb && f.cd.bomb > until) return 'cd';
  for (const i in f.au) { const c = f.au[i].cc; if (c && HARD.includes(c) && !(a.use || []).includes(c)) return 'cc'; } if (flag(f, 'frozen')) return 'cc';
  if (a.spell && !a.brk && (has(f, 'silence') || f.lock[a.school] > F.t)) return 'locked'; if (!a.spell && !a.me && !a.item && !a.trinket && !a.race && !a.shot && has(f, 'disarm') && !f.C.shapes && a.dmg) return 'locked';
  if ((a.pet || a.petOnly) && (!f.petKind || f.petOff > F.t || a.pet && f.petKind !== a.pet)) return 'pet';
  if (a.shield && f.shieldEquipped === false) return 'shield';
  if ((k === 'ambush' || k === 'backthrust') && f.weapon != null && f.weapon !== 'dagger') return 'weapon';
  if (a.tag === 'forbear' && f.cd.forbear > until) return 'cd';
  if (!soon && !a.off && f.gcd > deadline+1e-6) return 'gcd';
  if (!a.off && (f.cast || f.wind) && (!horizon || (f.cast || f.wind).end > deadline)) return 'busy';
  // A direct button can request just the form change from any distance.
  // Attack first checks whether the intended follow-up makes sense here.
  const shift=f.C.shapes && a.form && f.form !== a.form;
  if (shift && horizon===null) {
    if ((f.resName==='Mana' ? f.res : f.mana)+1e-8<10*shiftCost(f)) return 'res';
    return a.need==='calm' && !needs.calm(F,f) ? 'form' : null;
  }
  if (a.need && !needs[a.need](F, f, e, a))
    return a.need.startsWith('stealth') || a.need === 'calm' || a.need === 'knockout' ? 'stealth' : 'target';
  const reserve=(shift || a.pool || f.C.shapes && a.spell) && f.resName !== 'Mana';
  const price=shift ? 10 * shiftCost(f) : cost(f,a);
  let available=reserve ? f.mana : f.res;
  if (horizon && available < price)
    available=Math.min(100,available+horizon*(reserve ? mul(f,'mregen') : income(f)));
  if (f.C.stances && a.form && a.form !== f.form) available=Math.min(available,f.keepRage || 25);
  if (available+1e-8 < price || a.tap && f.hp / f.max < a.tap[0]+.05 || a.fin && f.cp < a.fin) return 'res';
  if (a.brk) { const hit = ccs(f).some(x => a.frees.includes(x.cc)) || a.frees.includes('slow') && slowed(f); if (!hit) return 'target'; }
  if (a.me) { return a.sneak && Object.values(f.au).some(x => x.dot && x.bad) && !a.disappearx ? 'stealth' : null; } if (a.cp && a.need === 'stealth' && !a.dmg) return null;
  if (e.stealth) return a.thrown || a.sees ? null : 'target'; if (F.foes && a.near && f === F.a) return foesNear(F, f, a.near).length ? null : 'range'; const d = dist(f, e), g = a.range || [0, REACH]; if (d < g[0] || d > reachOf(f,a)) return 'range'; return a.near || facing(f, e, 1.5) ? null : 'range';
};
const can = (F, f, k, soon, on) => why(F, f, k, soon, on) === null;
// Would a sensible player press it? Keeps the away fighter, the stand-in players and the lit buttons from wasting things.
const worth = (F, f, k, on) => {
  const a = A[k], e = on || other(F, f), wide = F.foes && f === F.a && (a.near || a.aoe || a.thrown), h = hard(e), s = soft(e);
  if (wide && !a.me) { const L = foesNear(F, a.near ? f : e, a.near || a.aoe || a.thrown); if (L.some(m => { const q = soft(m); return q && q.end - F.t > 1 && (a.dmg || a.dot); })) return false; if (a.near && !a.cc && !a.slow && L.length) return a.foe && !a.dmg ? L.some(m => !m.au[k]) : true; if (a.near && a.cc && L.some(m => !hard(m))) return true; }
  if (k === 'clingingearthtotem' && (f.au.quakingtotem || dist(f, e) > 10 || slowed(e) >= .5) || k === 'burningtotem' && (dist(f, e) > 20 || s)) return false;
  if (k === 'iciclespear' && !has(e, 'root') && e.hp > e.max * .15) return false;
  if (a.kick && !(e.cast && A[e.cast.k].spell) && !a.leap && !(k === 'earth')) return false;
  if (a.cc && !['stealth', 'knockout'].includes(a.need)) { const c = e.dr[a.cc[2]]; if (c && F.t - c.at < DR && c.n >= 2 || immune(e, a, a.cc[0])) return false; if (HARD.includes(a.cc[0]) && h && h.end - F.t > (a.cast || 0) + .4) return false; if (SOFT.includes(a.cc[0]) && bleeding(e)) return false; if (a.cc[0] === 'root' && (has(e, 'root') || h)) return false; if (a.cc[0] === 'disarm' && (e.ranged || has(e, 'disarm'))) return false; }
  if (a.cc && a.need && h && h.end - F.t > .5 && HARD.includes(a.cc[0])) return false;
  if (k === 'whirlpoolbolt' && dist(f, e) < 6 && (f.au.whirlpool?.n || 0) < 5 && e.hp > e.max * .2) return false;
  if (a.tag === 'seal' && activeSigil(f)) return false;
  if (a.tag === 'curse' && Object.values(e.au).some(x => x.tag === 'curse' && x.by === f.side && x.id !== k && x.end > F.t + 3)) return false;
  if (a.need === 'stealthBehind' && a.dmg && s) return true; if (s && s.end - F.t > (a.cast || 0) + .3 && (a.dmg || a.dot || a.dmgPer) && !a.cc) return false;
  if (!a.me && (flag(e, 'immAll') || !a.spell && flag(e, 'immPhys')) && !a.strip) return false; if (!a.me && a.spell && flag(e, 'ground') && !a.near && !['frost', 'earth', 'moonbeam', 'creepingrot', 'fairylight', 'stripmagic'].includes(k)) return false; const rf = flag(e, 'refl'); if (rf && rf.m.refl === a.school && !a.me) return false;
  if (a.slow && !a.dmg && slowed(e) >= a.slow[0]) return false; if (['hamstring', 'wing'].includes(k) && slowed(e) >= .4) return false; if (a.dot && !a.dmg && e.au[k] && e.au[k].end > F.t + 1.5) return false; if (a.foe && !a.dmg && !a.dot && e.au[k] && e.au[k].end > F.t + 1) return false;
  if (a.strip && !a.dmg && !Object.values(e.au).some(x => !x.bad && x.kind === 'magic')) return false; if (a.cures && !a.buff && !Object.values(f.au).some(x => x.bad && a.cures.includes(x.kind) && x.id !== 'daze')) return false;
  if (a.me && a.buff && f.au[k] && f.au[k].end > F.t + 1) return false; if (a.abs && f.au[k]) return false; if (a.me && a.hot && f.au[k]) return false; if (a.me && a.heal && !a.next && f.max - f.hp < a.heal * .7) return false; if (a.gain && a.me && !a.buff && f.res > 60) return false; if (a.mana && (f.C.shapes ? f.mana : f.res) > 55) return false; if (a.shift && f.form === a.shift && !has(f, 'root') && !slowed(f)) return false; if (a.burn && e.resName !== 'Mana') return false; if (a.wound === undefined && a.breakarmor && e.au.breakarmor && e.au.breakarmor.n >= 3) return false;
  if (a.frees && !a.buff && !a.sneak && !a.shift && !a.push) return true; return true;
};
const bleeding = e => { for (const i in e.au) if (e.au[i].dot && e.au[i].bad) return true; return false; };

// ---------------------------------------------------------------- pressing it
const strip = (F, f, n, kinds, bad, by) => { let c = 0; const L = Object.values(f.au).filter(x => !!x.bad === bad && kinds.includes(x.kind)).sort((p, q) => (q.cc ? 1 : 0) - (p.cc ? 1 : 0)); for (const x of L) if (c < n) { lose(F, f, x.id, 'dispelled'); c++; } if (c) say(F, f, 'unravelenemy', {n:c, by}); return c; };
const healSpell = (F, f, k, base, crit, recipient = f) => {
  const amount = mend(F, recipient, base * (crit ? 1.5 : 1), k, f);
  if (!amount || !crit) return;
  const ward = rankOf(f, 'n_5184'), protection = rankOf(f, f.cls === 'shaman' ? 'n_5250' : 'n_5192');
  if (ward) aura(F, recipient, 'aegis', {dur:10, abs:amount * .1 * ward, kind:'magic'});
  if (protection) aura(F, recipient, f.cls === 'shaman' ? 'ancestor' : 'inspired', {dur:10, kind:'magic', m:{inPhys:1 - protection * .04}});
};
const helpMe = (F, f, k, recipient = f) => {
  const a = A[k]; if (a.frees) for (const x of Object.values(f.au)) if (x.cc && a.frees.includes(x.cc) || x.slow && !x.cc && a.frees.includes('slow')) lose(F, f, x.id, k);
  if (a.cures) { const c = strip(F, f, a.n || 9, a.cures, true, k); if (a.cures.includes('bleed')) for (const x of Object.values(f.au)) if (x.bad && x.bleed) lose(F, f, x.id, k); if (c && a.healOn) mend(F, f, a.healOn * demonPower(f, a), k); }
  if (a.gain && a.me) f.res = Math.min(100, f.res + a.gain); if (a.mana && !a.chan) { if (f.C.shapes && f.resName !== 'Mana') f.mana = Math.min(100, f.mana + a.mana); else if (f.resName === 'Mana') f.res = Math.min(100, f.res + a.mana); }
  if (a.me && a.heal && !a.chan) { const cr = f.next && f.next.crit && a.spell || ['priest', 'shaman', 'paladin'].includes(f.cls) && a.spell && rnd(F) < .12;
    if (cr && f.cls === 'paladin') f.res = Math.min(100, f.res + a.cost * .14 * (f.tal.n_5046 || 0));
     if (cr) { f.next = null; for (const i of ['blessedfavor', 'clearmind']) lose(F, f, i, 'used'); } healSpell(F, f, k, a.heal, cr, recipient); } if (a.healPct && !a.chan) { const v = Math.min(f.max - f.hp, Math.round(f.max * a.healPct)); f.hp += v; say(F, f, 'heal', {ab:k, amt:v, hp:f.hp}); if (a.drainAll) f.res = 0; }
  if (a.abs) aura(F, recipient, k, {dur:a.abs[1], abs:a.abs[0] * f.U[2] * demonPower(f, a), only:a.only, kind:a.magic ? 'magic' : null, tag:a.tag}); if (a.hot && a.me) aura(F, recipient, k, {...(F.ally && {by:f.side}), dur:a.hot[1], dot:{per:-a.hot[0] / a.hot[1], tick:F.t + 1}, kind:a.magic ? 'magic' : null, m:a.buff});
  else if (a.buff) aura(F, f, k, {dur:k === 'slice' ? 6 + f.cp * 3 : a.buff.dur, m:a.buff, kind:a.magic ? 'magic' : null, tag:a.tag, left:a.buff.orbs || (a.buff.mend ? a.buff.mend[1] : 0)}); if (a.tag === 'forbear') f.cd.forbear = F.t + 60; if (a.next) f.next = {...a.next, by:k}; if (a.once) f.used1 = 1;
  if (k === 'wildswings') f.au[k].left = 4;
  if (k === 'slice') f.cp = 0;
  if (a.reset) for (const r of a.reset) delete f.cd[A[r]?.group || r]; if (a.tap) { f.hp -= Math.round(f.max * a.tap[0]); f.res = Math.min(100, f.res + a.tap[1]); } if (a.selfdmg) f.hp = Math.max(1, f.hp - Math.round(f.max * a.selfdmg));
  if (a.tag && a.tag.endsWith('Totem')) Object.assign(f.au[k], {x:f.x, z:f.z, tick:F.t + (k === 'burningtotem' || k === 'manatide' ? 3 : 0)});
  if (a.shift) { if (f.C.shapes && a.shift !== 'cat') reveal(F, f); bank(f); f.form = a.shift; pool(f); f.res = f.C.shapes ? a.shift === 'cat' ? Math.max(40, Math.min(f.energy, 100)) : a.shift === 'bear' ? 15 : f.mana : f.res; if (f.C.shapes && a.shift === 'travel') f.au.stagform = {id:'stagform', end:F.t + 999, of:999, m:{spd:1.4}}; else delete f.au.stagform; say(F, f, 'form', {form:f.form}); }
  if (a.sneak) { if (a.disappearx) { stopCast(F, f, 'disappearx'); for (const x of Object.values(f.au)) if (x.bad) lose(F, f, x.id, 'disappearx'); const e = other(F, f); stopCast(F, e, 'lost'); e.want = null; f.cp = f.cp; } f.stealth = true; f.sneakAt = F.t; say(F, f, 'stealthIn', {}); } if (a.dropcast) { const e = other(F, f); if (e.cast && !A[e.cast.k].me) stopCast(F, e, 'lost'); f.comb = -99; }
  if (a.kills) { f.petOff = F.t + (f.T.summon || 60); say(F, f, 'petOff', {sec:f.petOff - F.t, offered:1}); if (f.au.sharedsoul) lose(F, f, 'sharedsoul', 'lost'); } if (a.push && a.me) { const l = hypot(f.mx, f.mz), mx = l > .2 ? f.mx / l : 0, mz = l > .2 ? f.mz / l : -1; f.push = {mx, mz, end:F.t + .25, v:a.push / .25}; }
};
const land = (F, f, e, k, spot) => { // an area spell lands once on each enemy it reaches. Only the first gives points, healing and recoil
  if (k === 'roots' && F.foes && f === F.a && rankOf(f,'n_5358')) {
    hitOne(F,f,e,k,spot);
    for (const m of foesNear(F,e,8).filter(m=>m!==e && m.mob && !soft(m)).slice(0,rankOf(f,'n_5358'))) hitOne(F,f,m,k,spot,true);
    return;
  }
  const a = A[k]; if (!(F.foes && f === F.a && (a.near || a.aoe || a.thrown))) return hitOne(F, f, e, k, spot);
  const c = a.thrown ? spot : a.near ? f : e, L = foesNear(F, c, a.near || a.aoe || a.thrown).sort((p, q) => (q === e) - (p === e) || dist(c, p) - dist(c, q)).slice(0, a.most || 99); if (!L.length) return hitOne(F, f, e, k, spot); L.forEach((m, i) => hitOne(F, f, m, k, spot, i > 0));
};
const hitOne = (F, f, e, k, spot, extra) => {
  const a = A[k], phys = a.school === 'physical' || a.weapon;
  if (!a.quiet) reveal(F, f); if (a.sees) { reveal(F, e); e.seenTo = F.t + 8; return; } if (a.thrown && !extra) { say(F, f, 'boom', {ab:k, x:spot.x, z:spot.z}); if (hypot(e.x - spot.x, e.z - spot.z) > a.thrown) return say(F, f, 'miss', {ab:k, why:'range'}); }
  const cp = f.cp; if (a.fin) f.cp = 0; for (const w of ['dodged', 'dodgedMe', 'parried', 'guarded', 'kill']) if (a.need === w) f.win[w] = 0;
  if (a.leap) { const d = dist(f, e), g = Math.max(0, d - 2) / d; f.x += (e.x - f.x) * g; f.z += (e.z - f.z) * g; f.push = null; }
  if (a.selfdmg && !extra) f.hp = Math.max(1, f.hp - Math.round(f.max * a.selfdmg)); if (a.gain) f.res = Math.min(100, f.res + a.gain); if (!a.quiet) fight(F, f, e);
  if (a.spell && !a.near && !a.castable) { const g = flag(e, 'ground'); if (g) { lose(F, e, g.id, 'used'); return say(F, f, 'miss', {ab:k, why:'grounded'}); } const r = flag(e, 'refl'); if (r && r.m.refl === a.school) { lose(F, e, r.id, 'used'); say(F, f, 'miss', {ab:k, why:'reflected'}); const t = f; f = e; e = t; } }
  if (flag(e, 'immAll')) return say(F, f, 'miss', {ab:k, why:'immune'}); if (a.strip) strip(F, e, a.strip, ['magic'], false, k);
  if (a.petcc && e.petKind) { if (e.petOff > F.t) return; const sec = a.petcc * (1 - .2 * rankOf(e,'n_5086')); e.petOff = F.t + sec; if (e.au.sharedsoul) lose(F, e, 'sharedsoul', 'lost'); return say(F, e, 'petOff', {sec}); }
  if (a.cp && !a.dmg && !a.cc && !a.dot) { f.cp = Math.min(5, f.cp + a.cp); return; }
  let r = 1; const held = a.held && (has(e, 'root') || soft(e)) ? a.held : 1;
  if (a.pct) r = hurt(F, f, e, e.max * a.pct / (f.p * (e.mob ? 1 : toll(e)) * ARMOR[e.cls]), k, {sure:1}); // a share of your health, whoever you are
  else if (a.dmg || a.dmgPer) r = hurt(F, f, e, ((a.dmg || 0) + (a.dmgPer || 0) * cp) * held, k, {sure:a.sure || a.thrown, shot:a.shot, school:a.weapon ? 'physical' : a.school}); else if (phys && !a.shot && !a.near && !a.quiet && !a.item && !a.leap && rnd(F) < .04 && !hard(e)) { say(F, f, 'miss', {ab:k, why:'miss'}); r = -1; }
  if (r < 0) return; if (a.recoil) f.hp = Math.max(1, f.hp - Math.round(e.hp > 0 ? f.max * a.recoil * .5 : 0)); if (a.leech && r > 1) mend(F, f, r * .8, k); if (a.heal && !a.me && !extra) {
    const favor = k === 'sacredjolt' && f.au.blessedfavor;
    if (favor) { lose(F, f, 'blessedfavor', 'used'); f.next = null; f.res = Math.min(100, f.res + a.cost * .14 * (f.tal.n_5046 || 0)); }
    mend(F, f, a.heal * (favor ? 1.5 : 1), k);
  } if (a.cp) f.cp = Math.min(5, f.cp + a.cp); if (a.buff && !a.me) aura(F, f, k, {dur:a.buff.dur, m:a.buff});
  if (k === 'markedgrave') aura(F, e, k, {dur:4, by:f.side, bad:1, stored:0});
  if (k === 'openvein') aura(F, e, k, {dur:15, by:f.side, bad:1});
  if (k === 'shiv' && f.tal.n_5168 && rnd(F) < f.tal.n_5168 * .2) f.cp = Math.min(5, f.cp + 1);
  if (k === 'judge' || k === 'swiftverdict') {
    const seal = activeSigil(f);
    if (seal?.id === 'sigiljustice') cc(F, f, e, 'sigiljusticestun', 'stun', 2, 'proc');
    if (seal && k === 'judge') {
      f.res = Math.min(100, f.res + A[seal.id].cost * .2 * (f.tal.n_5071 || 0));
      lose(F, f, seal.id, 'used');
    }
  }
  if (a.kick && e.cast && A[e.cast.k].spell) { const s = A[e.cast.k].school; stopCast(F, e, 'kicked'); const sec = a.kick * demonPower(f, a); e.lock[s] = F.t + sec; say(F, e, 'locked', {sec, school:s}); }
  if (a.burn && e.resName === 'Mana') { const m = Math.min(e.res, a.burn); e.res -= m; if (a.gainburn) f.res = Math.min(100, f.res + m); }
  if (a.dot && !blockedKind(e, a)) aura(F, e, k, {dur:a.dot[1], bad:1, by:f.side, dot:{per:(a.dot[0] + (a.dotPer || 0) * cp) / a.dot[1], tick:F.t + 1, leech:a.leech}, kind:a.kind || null, bleed:a.bleed, tag:a.tag, m:a.foe}); else if (a.foe && !blockedKind(e, a)) aura(F, e, k, {dur:a.foe.dur, bad:1, by:f.side, m:a.foe, kind:a.kind || null, tag:a.tag});
  if (a.cc) cc(F, f, e, a.dot ? k + 'cc' : k, a.cc[0], a.cc[1] * demonPower(f, a) + (a.ccPer || 0) * Math.max(0, cp - 1), a.cc[2]);
  if (a.slow) { if (immune(e, a, 'slow') || blockedKind(e, a)) say(F, e, 'resist', {ab:k, kind:'slow'}); else { aura(F, e, a.dot || a.cc ? k + 'slow' : k, {dur:a.slow[1], bad:1, by:f.side, slow:a.slow[0], kind:a.kind || null, tag:a.tag}); say(F, e, 'slow', {sec:a.slow[1]}); } }
  if (a.wound) aura(F, e, k, {dur:a.wound[1], bad:1, by:f.side, wound:a.wound[0]}); if (a.breakarmor) aura(F, e, 'breakarmor', {dur:20, bad:1, by:f.side, n:Math.min(5, (e.au.breakarmor ? e.au.breakarmor.n : 0) + 1)});
  const T = f.T, roll = p => p && rnd(F) < p; if (k === 'hamstring' && roll(Math.max(T.betterhamstring || 0,.05 * rankOf(f,'n_5007')))) cc(F, f, e, 'betterhamstring', 'root', rankOf(f,'n_5007') ? 5 : 4, 'root');
  if (k === 'wing' && roll(rankOf(f,'n_5115') / 15)) cc(F,f,e,'wingroot','root',5,'root'); if (a.school === 'frost' && a.slow && roll(T.bittercold)) { cc(F, f, e, 'bittercold', 'root', 4, 'root'); if (e.au.bittercold) e.au.bittercold.ice = 1; } if (a.school === 'fire' && a.dmg && roll(T.impact)) cc(F, f, e, 'impact', 'stun', 2, 'proc'); if (a.school === 'shadow' && a.dmg && roll(T.lightsout)) cc(F, f, e, 'lightsout', 'stun', 2, 'proc'); if (k === 'spiritflame' && roll(T.eruption * 2)) cc(F, f, e, 'eruption', 'stun', 3, 'proc'); if ((k === 'bolt' || k === 'chain') && roll(T.overload)) hurt(F, f, e, a.dmg * .5, k, {school:'nature'});
};
const blockedKind = (e, a) => Object.values(e.au).some(x => x.m && x.m.immK && (x.m.immK.includes(a.kind) || a.bleed && x.m.immK.includes('bleed')));
const fire = (F, f, k, on) => {
  if (!can(F, f, k, false, on)) return false; const a = A[k], e = on || other(F, f);
  const recipient = support(F, f, a) ? on || weakest(F) : f;
  if (f.C.shapes) { if (a.form && f.form !== a.form) { const s = {cat:'catform', bear:'bearform'}[a.form]; bank(f); f.mana = Math.max(0,f.mana - 10 * shiftCost(f)); if (f.resName === 'Mana') f.res = f.mana; say(F, f, 'use', {ab:s}); f.gcd = F.t + 1.5; helpMe(F, f, s); return 'shift'; } // one press shifts, the next one uses it
    if ((a.caster || a.spell && !a.off && !a.shift && k !== 'fairylight') && f.form && !(f.form === 'owlform' && !(a.heal || a.hot))) { bank(f); f.form = null; pool(f); f.res = f.mana; delete f.au.stagform; reveal(F, f); say(F, f, 'form', {form:null}); } }
  else if (f.C.stances && a.form && a.form !== f.form) { f.form = a.form; f.res = Math.min(f.res, f.keepRage || 25); say(F, f, 'form', {form:f.form}); } else if (f.form === 'shadow' && a.school === 'holy' && !['wordwarding', 'unravelenemy', 'unravelmagic', 'purgedisease', 'wardfear', 'clearmind'].includes(k)) { f.form = null; say(F, f, 'form', {form:null}); }
  if (f.shieldEquipped == null && a.shield && !f.T.board) { f.boardTo = F.t + 5; f.board = true; }
  if (a.item) { f.bag[k]--; const u = F.used[hero(F, f) ? 'a' : 'b']; u[k] = (u[k] || 0) + 1; say(F, f, 'item', {ab:k}); }
  const c = cost(f, a); if ((a.pool || f.C.shapes && a.spell) && f.resName !== 'Mana') f.mana = Math.max(0,f.mana-c); else f.res = Math.max(0,f.res-c); if (f.C.shapes && f.resName === 'Mana') f.mana = f.res; if (f.next && f.next.free && a.spell && a.cost) f.next.free = 0;
  // Prevent two off-GCD verdicts landing on the same swing in solo hunts.
  if (f.soloField && (k === 'judge' || k === 'swiftverdict')) {
    const otherVerdict = k === 'judge' ? 'swiftverdict' : 'judge';
    f.cd[otherVerdict] = Math.max(f.cd[otherVerdict] || 0, F.t + 2);
  }
  if (a.potion) f.cd.potion = F.t + 120; if (a.bomb) f.cd.bomb = F.t + 60; if (a.cd) f.cd[a.group || k] = F.t + recovery(f,k,a);
  if (!a.off) { const g = f.gcdLen; f.gcd = F.t + g; say(F, f, 'gcd', {ab:k, sec:g}); } if (f.au.wolf && k !== 'wolf' && !a.off) lose(F, f, 'wolf', 'cancel');
  const inst = f.next && f.next.instant && a.spell && a.cast && !a.chan; if (inst) { const by = f.next.by; f.next = null; lose(F, f, by, 'used'); }
  if (a.cast && !inst) { if (!a.me || a.dmg) reveal(F, f); const s = (a.cast - (k === 'searmana' ? .5 * rankOf(f,'n_5181') : 0)) * (a.spell ? mul(f, 'castx') / (f.R.haste || 1) : 1); const faster = k === 'sacredlight' && f.au.lightwithin; if (faster) lose(F, f, 'lightwithin', 'used'); f.cast = {k, from:F.t, end:F.t + s - (faster ? 1 : 0), chan:a.chan ? {n:a.chan, done:0} : null, ...(F.foes && (F.ally || f === F.a) ? {on:a.me ? recipient.side : e.side} : {})}; say(F, f, 'cast', {ab:k, end:f.cast.end, chan:!!a.chan, ...(F.ally && {on:f.cast.on})}); }
  else if (a.windup) { reveal(F, f); f.wind = {k, from:F.t, end:F.t + a.windup, spot:{x:e.x, z:e.z}, ...(F.foes && hero(F, f) ? {on:e.side} : {})}; say(F, f, 'windup', {ab:k, end:F.t + a.windup}); }
  else if (a.arm) { say(F, f, 'use', {ab:k}); f.arm = {k, at:F.t + a.arm, x:f.x, z:f.z, end:F.t + 20}; }
  else { say(F, f, 'use', {ab:k, ...(F.ally && {on:a.me ? recipient.side : e.side})}); if (a.me) helpMe(F, f, k, recipient); else land(F, f, e, k); }
  return true;
};
const chanTick = (F, f, e, k) => { if (F.foes && f === F.a && A[k].aoe) for (const m of foesNear(F, e, A[k].aoe)) if (m !== e) chanOne(F, f, m, k); if (F.foes && e.hp <= 0) return stopCast(F, f, 'dead'); chanOne(F, f, e, k); };
const chanOne = (F, f, e, k) => { const a = A[k], n = a.chan; if (a.me) { if (a.heal) {
    if (k === 'contritionheal' && f.next?.by === 'clearmind') { f.cast.blessed = true; f.next = null; lose(F, f, 'clearmind', 'used'); }
    healSpell(F, f, k, a.heal / n, f.cast.blessed || k === 'contritionheal' && rnd(F) < .12, e);
  } if (a.healPct) mend(F, f, f.max * a.healPct / n / f.U[2], k); if (a.mana) f.res = Math.min(100, f.res + a.mana / n); return; }
  if (e.stealth || flag(e, 'immAll')) return stopCast(F, f, 'lost'); if (a.dmg) { const r = hurt(F, f, e, a.dmg / n, k, {sure:1, school:a.school}); if (a.leech && r > 0) mend(F, f, r, k); } if (a.burn && e.resName === 'Mana') { const m = Math.min(e.res, a.burn / n); e.res -= m; if (a.gainburn) f.res = Math.min(100, f.res + m); } if (a.slow && !immune(e, a, 'slow')) aura(F, e, k, {dur:a.slow[1] / 2 + (k === 'icestorm' ? 2 * rankOf(f,'n_5295') / 3 : 0), bad:1, by:f.side, slow:a.slow[0], kind:'magic'}); };

// ---------------------------------------------------------------- the rotation
// A press has one fixed deadline. Recheck eligibility each tick so a target
// change, lost proc or broken stealth can release the queue immediately.
// Previewing never consumes a step, and a failed cast never advances it.
const next = (F, f, end, orders=false, preview=false) => {
  if (!orders && (f.gcd>end+1e-6 || f.cast?.end>end+1e-6 || f.wind?.end>end+1e-6)) return null;
  const e=other(F,f);
  const left=Math.max(0,Math.min(QUEUE,end-F.t));
  const eligible=s=>{
    const a=A[s.do];
    if (!a || !test(F,f,e,s)) return false;
    if (orders) return can(F,f,s.do,preview) && worth(F,f,s.do);
    // Do not start a stationary cast that walk() will immediately cancel.
    // Away fighters plan their movement around the cast they are considering.
    if (a.cast && !a.moving && !(f.next?.instant && a.spell && !a.chan) &&
        (f.mx || f.mz) && !isAway(F,f) && moveSpeed(f)>0) return false;
    // Don't spend an Attack on refreshing a long bleed or burn, or burn
    // an interrupt into a cast that will finish before our lockout ends.
    if (a.dot && !a.cc && e.au[s.do]?.end > F.t+(a.cast||0)+1.5) return false;
    if (a.kick && !a.leap && !a.dmg && e.cast?.end <= Math.max(f.gcd, F.t+STEP)) return false;
    if (a.leap && has(f,'root')) return false;
    return !why(F,f,s.do,false,undefined,left) && worth(F,f,s.do);
  };
  // Only the stock Attack plan adapts. Direct buttons and edited orders stay literal.
  if (!orders && f.soloField && f.suggested && e.mob) {
    const d=dist(f,e), pack=up(F).length>1, hurt=f.hp<f.max*.55;
    let picks=[];
    if (f.cls==='hunter') {
      picks=d<8 ? ['weaselbite','answeringblow','runningkick','talonstrike','firetrapx','wing'] :
        [f.T.lone && d>=18 && 'dazingshot',pack && 'multi', d>=18 && 'longshot', d>=18 && 'steadyshot','arcane','multi','dazingshot'];
    } else if (f.cls==='mage' && f.spec===1 && (pack || d<12 || hurt)) {
      picks=[d<=10 && 'wavefire',d<=10 && pack && 'cone','fireburst','singe','fireball'];
    } else if (f.fieldHealer && hurt) {
      picks=['wordwarding','bark','sacredshield'];
    }
    const pick=picks.find(k=>k && f.kit.includes(k) && eligible({do:k}));
    if (pick) return {do:pick,open:f.opener.length};
  }
  let open=f.open;
  for (;open<f.opener.length;open++) {
    const s=f.opener[open];
    if (eligible(s)) return {do:s.do, open:open+1};
    if (orders && F.t<2 && s.wait) return null;
  }
  for (let i=0;i<f.loop.length;i++) {
    const at=(f.ptr+i)%f.loop.length, s=f.loop[at];
    if (eligible(s)) return {do:s.do,at,open};
    // Away plans can deliberately pool for a signature move. A player tap
    // only waits for income guaranteed inside its own queue window.
    if (orders && s.wait && test(F,f,e,s) && worth(F,f,s.do) &&
        why(F,f,s.do,preview)==='res' && !(A[s.do].fin>f.cp)) return null;
  }
  return null;
};
const ordersPeek = (F,f) => next(F,f,F.t,true,true)?.do;
const doPress = (F, f, k, on) => {
  if (f.flee && k === 'attack') return false; if (k !== 'attack') return fire(F, f, k, on);
  if (f.gcd > F.t + 1e-6 || f.cast || f.wind || hard(f)) return false; const n = next(F, f, f.want.end, !f.want.manual); if (!n) return false;
  const r = fire(F, f, n.do); if (!r) return false; f.open = r === 'shift' ? f.open : n.open; if (n.at !== undefined && r !== 'shift') f.ptr = (n.at + 1) % f.loop.length; return true;
};
// Inputs. side is 'a' or 'b'. Anything the player does keeps them in control; three seconds of nothing hands over to the away fighter.
// One input owner. A change of hands cancels the old request, never a cast in progress.
const select = (F, side) => {
  if (!F.ally || F.over || F.a.flee || side !== null && (side !== 'a' && side !== 'p' || F.fixed && side !== F.fixed)) return false;
  if (F.selected === side) return true;
  F.selected = side;
  for (const f of [F.a, F.ally]) {
    f.mx = f.mz = 0; f.hold = false; f.want = null;
    f.ctl = f.side === side ? 'live' : 'away';
    if (f.ctl === 'live') f.touched = F.t;
  }
  return true;
};
const control = (F, side) => F.ally && (side !== F.selected || F.a.flee || F.over) ? null : at(F, side);
const live = (F, side) => { const f = control(F, side); if (f) { f.touched = F.t; if (F.ally) f.ctl = 'live'; } return f; };
const press = (F, side, k = 'attack', on) => {
  const f = control(F, side);
  if (!f) return;
  if (on == null && own(A, k) && support(F, f, A[k])) on = weakest(F).side;
  if (on != null) {
    const target = actor(F, on);
    if (!target || target.hp <= 0 || !own(A, k) || !accepts(F, f, A[k], target)) return;
  }
  live(F, side);
  f.want = {k, end:F.t + QUEUE + 1e-6, ...(k === 'attack' && {manual:true}), ...(on != null ? {on} : {})};
};
const move = (F, side, mx, mz) => { const f = mx || mz ? live(F, side) : control(F, side); if (!f) return; const l = Math.max(1, hypot(mx, mz)); f.mx = mx / l; f.mz = mz / l; };
const hold = (F, side, on) => { const f = live(F, side); if (f) f.hold = !!on; }; // no longer does anything. Kept so older pages and recorded inputs still run
const flee = (F, side) => {
  const f = at(F, side);
  if (!f || f.flee || F.over) return;
  for (const member of F.ally ? [F.a, F.ally] : [f]) {
    member.flee = true; stopCast(F, member, 'flee');
    if (F.ally) { member.want = null; member.mx = member.mz = 0; }
  }
  say(F, f, 'flee', {});
};
// Looking at the next step never advances the rotation or extends the buffer.
const peek = (F,side) => {
  const f=at(F,side);
  if (!f || f.flee || hard(f)) return null;
  return next(F,f,f.want?.manual ? f.want.end : F.t+QUEUE)?.do ?? null;
};
const isAway = (F, f) => !!F.ally && hero(F, f) && F.selected !== f.side || f.ctl === 'away' || !f.manualOnly && F.t - f.touched > HANDS_OFF;

// ---------------------------------------------------------------- one step of time
// A charm follows the priest's focus. With no other foe, send the victim away to make room to heal.
const obeyPriest = (F, f, charm) => {
  const priest = actor(F, charm.by);
  if (!priest || priest.hp <= 0 || priest.flee || dist(priest, f) > 40) return lose(F, f, charm.id, 'lost');
  const mark = F.foes && priest === F.a && up(F).find(m => m === F.b && m !== f && !m.stealth && !soft(m));
  const goal = mark || priest, d = dist(f, goal), range = f.far || REACH;
  f.push = null; f.yaw = wrap(bearing(f, goal) + (mark ? 0 : PI));
  if (mark && d <= range) {
    if (F.t >= f.swing) {
      f.swing = F.t + f.C.swing[0];
      hurt(F, priest, mark, f.C.swing[1] * f.p / (priest.p * priest.U[1]), 'mindcontrol', {school:f.far ? 'shadow' : 'physical', swing:1});
    }
  } else if (!has(f, 'root') && (mark || d < 28)) {
    const delta = RUN * STEP * (1 - slowed(f));
    f.x += delta * sin(f.yaw); f.z += delta * cos(f.yaw);
  }
};
const runSpeed = f => RUN * (immune(f, null, 'slow') ? 1 : 1 - slowed(f)) * mul(f, 'spd') * (f.R.spd || 1) * (f.stealth ? .8 : 1);
// Voluntary movement before the backpedal penalty, for the local player's display only.
const moveSpeed = f => f.hp <= 0 || f.push || hard(f) || has(f, 'root') || flag(f, 'frozen') ? 0 : runSpeed(f);
const walk = (F, f, e) => {
  const h = hard(f), want = bearing(f, e), root = has(f, 'root'), ice = flag(f, 'frozen');
  if (h && h.id === 'mindcontrol') return obeyPriest(F, f, h);
  if (h && h.cc === 'fear') { const d = h.dir + Math.floor((F.t - (h.end - h.of)) / 1.6) * 2.1, v = 5 * (1 - slowed(f)); if (!root) { f.x += sin(d) * v * STEP; f.z += cos(d) * v * STEP; f.yaw = wrap(d); } return void (f.push = null); }
  if (!h && !e.stealth && !ice) { const g = wrap((f.look && F.t < f.look.end ? bearing(f, f.look) : want) - f.yaw), t = 7; f.yaw = wrap(f.yaw + Math.max(-t * STEP, Math.min(t * STEP, g))); }
  if ((h || ice) && !f.push) return; let mx = f.mx, mz = f.flee && !f.mx && !f.mz ? -1 : f.mz, v = runSpeed(f); if (mz < 0) v *= f.flee ? 1.3 : f.running ? .8 : .75; if (root) v = 0;
  if (f.push) { if (F.t >= f.push.end) f.push = null; else { mx = f.push.mx; mz = f.push.mz; v = f.push.v; } } if (h && !f.push) return;
  if ((mx || mz) && v && f.cast && !A[f.cast.k].moving) stopCast(F, f, 'moved'); if ((mx || mz) && v) f.still = F.t; if (!(mx || mz) || !v) return;
  const s = sin(want), c = cos(want); f.x += (mz * s + mx * c) * v * STEP; f.z += (mz * c - mx * s) * v * STEP;
  const d = dist(f, e); if (d < BODY) { const q = d || 1; f.x = e.x - (e.x - f.x) / q * BODY; f.z = e.z - (e.z - f.z) / q * BODY; }
};
// A totem remains where it was dropped. Recasting the same element replaces its aura.
const pulseTotems = (F, f, e) => {
  for (const k of ['burningtotem', 'clingingearthtotem', 'manatide']) {
    const b = f.au[k]; if (!b || b.tick > F.t + .00001 || b.tick > b.end + .00001 || k === 'clingingearthtotem' && b.tick >= b.end) continue;
    b.tick += k === 'clingingearthtotem' ? 1 : 3;
    if (k === 'manatide') { if (dist(f, b) <= 20) f.res = Math.min(100, f.res + 6); continue; }
    const L = F.foes && f === F.a ? up(F) : [e];
    if (k === 'burningtotem') {
      const within = m => !m.stealth && !soft(m) && m.hp > 0 && dist(m, b) <= 20;
      const m = within(e) ? e : L.find(within);
      if (m) hurt(F, f, m, 44, k, {direct:false});
    } else for (const m of L) if (dist(m, b) <= 10 && !immune(m, A[k], 'slow')) {
      aura(F, m, 'earthslow', {by:f.side, dur:1.1, bad:1, slow:.5});
      if (!b.placed && rankOf(f, 'n_5226')) cc(F, f, m, 'earthroot', 'root', 2, 'root');
    }
    b.placed = true;
  }
};
// One running simulation for both members. A monster changes focus only after a
// meaningful threat lead. A cast already underway still belongs to its original target.
const chooseThreat = (F, m) => {
  if (!m.mob || m.hp <= 0 || m.running) return;
  const next = m.aim === 'a' ? 'p' : 'a';
  if (m.threat[next] <= m.threat[m.aim] * 1.15) return;
  m.aim = next; m.thinkAt = F.t;
  say(F, m, 'focus', {on:next});
};
// Steering is relative to each hero's own target. Keep the same basis for a dodge
// or a return to healing range, even when another enemy has the hero's attention.
const steer = (F, f, point, direction) => {
  const e = other(F, f), dx = point.x - f.x, dz = point.z - f.z;
  const x = e.x - f.x, z = e.z - f.z, d = hypot(dx, dz) * hypot(x, z) || 1;
  f.mx = direction * (dx * z - dz * x) / d;
  f.mz = direction * (dx * x + dz * z) / d;
};
const orders = (F, f) => {
  f.mx = f.mz = 0;
  if (f.flee) { f.intent = 'retreat'; return; }
  if (hard(f)) { f.intent = 'held'; return; }
  const danger = F.foes.find(m => m.hp > 0 && m.cast?.k === 'mcrush' && m.cast.end - F.t < 1.85 && dist(f, m) < reachOf(m, A.mcrush) + CAST_LEEWAY + .6);
  if (danger && (!f.cast || f.cast.end > danger.cast.end - .7)) {
    f.intent = 'dodge';
    steer(F, f, danger, -1);
    return;
  }
  if (f === F.a) {
    const attacker = f.cls==='warrior'&&F.foes.find(m => m.hp > 0 && m.aim === 'p' && !m.running);
    if (attacker) {
      aim(F, attacker);
      f.intent = 'protect';
      f.mz = dist(f, attacker) > 2.5 ? 1 : 0;
      if (!f.want && !f.cast && !f.wind) {
        if (can(F, f, 'charge', false)) f.want = {k:'charge', end:F.t + QUEUE};
        else f.want = {k:'attack', end:F.t + QUEUE};
      }
      return;
    }
    f.intent = 'attack';
    think(F, 'a', f.brain, SKILL[f.skill], () => rnd(F));
    return;
  }
  if(F.assistCaptain&&F.b.hp>0&&!F.b.stealth)aim(F,F.b,f);
  if(F.focusRunner){
    const runner=F.foes.find(m=>m.hp>0&&(m.running||m.call||F.story&&m===F.foes[1]&&!m.ran));
    if(runner)aim(F,runner,f);
  }
  if(f.cls!=='priest'){
    f.intent='attack';
    think(F,'p',f.brain,SKILL[f.skill],()=>rnd(F));
    return;
  }
  // Eda uses her real kit, mana, range and cooldowns. She may have inherited a
  // manual cast. Finish it before choosing a different action or moving to help.
  if (f.cast || f.wind || f.want) return;
  const injured = weakest(F), pct = injured.hp / injured.max;
  if (pct < .8) {
    f.intent = 'heal';
    if (dist(f, injured) > aidRange - 1) { steer(F, f, injured, 1); return; }
    const priority = pct < .35 ? ['wordwarding','flash','contritionheal'] : ['flash','contritionheal'];
    for (const k of priority) if (can(F, f, k, false, injured)) {
      f.want = {k, on:injured.side, end:F.t + QUEUE};
      return;
    }
    if (f.gcd > F.t) return;
  }
  const e = other(F, f);
  if (dist(f, F.a) > 22) { f.intent = 'follow'; steer(F, f, F.a, 1); return; }
  f.intent = 'attack';
  if (dist(f, e) > 27) f.mz = 1;
  else if (!soft(e) && can(F, f, 'smite', false)) f.want = {k:'smite', on:e.side, end:F.t + QUEUE};
};
const step = F => {
  if (F.over) return F; F.t += STEP; if (F.foes) arrive(F); const Q = F.ally ? rnd(F) < .5 ? [F.a, F.ally, ...F.foes] : [...F.foes, F.a, F.ally] : F.foes ? rnd(F) < .5 ? [F.a, ...F.foes] : [...F.foes, F.a] : rnd(F) < .5 ? [F.a, F.b] : [F.b, F.a];
  for (const f of Q) {
    if (F.foes && f.hp <= 0) continue;
    if (F.ally && f.mob) chooseThreat(F, f);
    const e = other(F, f);
    f.res = Math.min(100, f.res + income(f) * STEP);
    if (f.C.shapes) { bank(f); if (f.resName !== 'Mana') f.mana = Math.min(100, f.mana + 1 * mul(f, 'mregen') * STEP); if (f.resName !== 'Energy') f.energy = Math.min(100, f.energy + 11 * STEP); }
    const dr = add(f, 'drain'); if (dr && f.resName === 'Mana') f.res = Math.max(0, f.res - dr * STEP); if (f.boardTo && f.boardTo < F.t && !f.T.board) { f.board = false; f.boardTo = 0; }
    if (f.au.markedgrave && F.t >= f.au.markedgrave.end) {
      const mark = f.au.markedgrave;
      lose(F, f, 'markedgrave', 'time');
      const source = actor(F, mark.by);
      if (source && mark.stored) hurt(F, source, f, mark.stored, 'markedgrave', {direct:false});
    }
    if (f.cls === 'shaman') pulseTotems(F, f, e);
    for (const i of Object.keys(f.au)) { const x = f.au[i]; if (!x) continue; if (x.dot && F.t >= x.dot.tick) { x.dot.tick += 1; if (x.dot.per < 0) mend(F, f, -x.dot.per, i, F.ally && x.by ? actor(F, x.by) : f); else { const src = x.by ? actor(F, x.by) : e; if (!src) { lose(F, f, i, 'lost'); continue; } const r = hurt(F, src, f, x.dot.per, i, {direct:false, school:x.dot.school}); if (i === 'embers') x.dot.left--; if (x.dot.leech && r > 0) mend(F, src, r * .8, i); if (i === 'creepingrot' && src.T.duskfalls && rnd(F) < src.T.duskfalls && !src.next) { src.next = {instant:1, by:'duskfalls'}; aura(F, src, 'duskfalls', {dur:10}); } } } if (x.cc === 'turnsheep') f.hp = Math.min(f.max, f.hp + f.max * .02 * STEP); if (f.au[i] === x && F.t >= x.end) { lose(F, f, i, 'time'); if (f.next && f.next.by === i) f.next = null; } }
    const tr = flag(f, 'quakingtotem'); if (tr && (tr.x == null || dist(f, tr) <= 20) && F.t >= (tr.tick || 0)) { tr.tick = F.t + 1.5; for (const x of ccs(f)) if (['fear', 'charm', 'sleep'].includes(x.cc) && F.t - (x.end - x.of) > .5) lose(F, f, x.id, 'quakingtotem'); }
    if (f.stealth && F.t > (f.sneakAt || 0) + 12 && f.sneakAt) reveal(F, f); if (f.stealth && (e.seenTo > F.t || f.au.fairylight || f.au.mark)) reveal(F, f); sync(F, f);
    if (f.mob) mobThink(F, f); else if (F.ally && (isAway(F, f) || f.flee)) orders(F, f); else if (isAway(F, f)) think(F, f === F.a ? 'a' : 'b', f.brain, SKILL[f.skill], () => rnd(F)); else if (f.brain.on) f.brain = {};
    if (f.wind && F.t >= f.wind.end - 1e-6) {
      const w = f.wind, target = w.on == null ? e : actor(F, w.on);
      if (!accepts(F, f, A[w.k], target)) stopCast(F, f, 'lost');
      else { f.wind = null; land(F, f, target, w.k, w.spot); }
    }
    if (f.cast) { const c = f.cast, a = A[c.k], eAt = c.on != null ? actor(F, c.on) : a.me ? f : e; if (!accepts(F, f, a, eAt) || a.pet && f.petOff > F.t || support(F, f, a) && eAt.hp <= 0) stopCast(F, f, 'lost'); else if (support(F, f, a) && dist(f, eAt) > aidRange + CAST_LEEWAY) stopCast(F, f, 'range'); else if (c.chan) { const each = (c.end - c.from) / c.chan.n; while (f.cast === c && c.chan.done < c.chan.n && F.t >= c.from + each * (c.chan.done + 1) - 1e-6) { c.chan.done++; chanTick(F, f, eAt, c.k); } if (f.cast === c && !a.me && dist(f, eAt) > a.range[1] + 6) stopCast(F, f, 'range'); if (f.cast === c && c.chan.done >= c.chan.n) { if (c.k === 'arcanedarts') lose(F, f, 'arcanecharge', 'used'); f.cast = null; say(F, f, 'castEnd', {ab:c.k, ...(F.ally && {on:eAt.side})}); } }
      else if (F.t >= c.end - 1e-6) { f.cast = null; if (F.foes && !f.mob && !a.me && eAt.hp <= 0) { say(F, f, 'miss', {ab:c.k, why:'dead'}); }
        else { say(F, f, 'castEnd', {ab:c.k, ...(F.ally && {on:eAt.side})});
          if (F.ally && c.k === 'mcrush') {
            for (const member of [F.a, F.ally]) {
              if (dist(f, member) <= reachOf(f,a) + CAST_LEEWAY) land(F, f, member, c.k);
              else say(F, f, 'miss', {ab:c.k, on:member.side, why:'range'});
            }
          } else if (a.ally) mobHeal(F, f, c.k); else if (a.me) helpMe(F, f, c.k, eAt); else if (!eAt.stealth && dist(f, eAt) <= reachOf(f,a) + CAST_LEEWAY && (!a.need || needs[a.need](F, f, eAt, a))) land(F, f, eAt, c.k); else say(F, f, 'miss', {ab:c.k, why:'range'}); } } }
    if (f.arm && F.foes) { const t = f.arm, m = F.t >= t.at && F.foes.find(x => x.hp > 0 && hypot(x.x - t.x, x.z - t.z) < 3.5 && !(soft(x))); if (F.t > t.end) f.arm = null; else if (m) { f.arm = null; say(F, f, 'trap', {ab:t.k, on:m.side}); hitOne(F, f, m, t.k); } }
    else if (f.arm) { const t = f.arm; if (F.t > t.end) f.arm = null; else if (F.t >= t.at && !e.stealth && hypot(e.x - t.x, e.z - t.z) < 3.5) { f.arm = null; say(F, f, 'trap', {ab:t.k}); land(F, f, e, t.k); } }
    if (f.want) {
      const {k, on, end} = f.want, target = on == null ? undefined : actor(F, on);
      if (end < F.t || on != null && (!own(A, k) || !accepts(F, f, A[k], target) || target.hp <= 0)) f.want = null;
      else if (doPress(F, f, k, target)) f.want = null;
    }
    const sf = soft(e), ready = !hard(f) && !f.stealth && !f.flee && !e.stealth && !sf && !flag(f, 'frozen'), hst = mul(f, 'haste') * (f.R.haste || 1);
    if (ready && dist(f, e) <= REACH && F.t >= f.swing && !f.cast && !f.wind && !(f.form && ['travel'].includes(f.form)) && !flag(f, 'noswing') && facing(f, e, 1.3)) { const w = f.C.shapes ? f.form === 'cat' ? [1, 58] : f.form === 'bear' ? [2.4, 105] : [2.5, 45] : f.C.swing, dis = has(f, 'disarm') && !f.C.shapes; f.swing = F.t + w[0] / hst; let r = hurt(F, f, e, w[1] * (dis ? .4 : 1), 'swing', {swing:1}); if (r >= 0 && (f.C.rage || f.form === 'bear')) f.res = Math.min(100, f.res + (f.C.rage || 13)); if (r >= 0) onHit(F, f, e, w[1]); }
    if (f.C.shot && ready && !f.cast && F.t - f.still > .5 && F.t >= f.shot && dist(f, e) >= 8 && dist(f, e) <= 38) weaponShot(F, f, e, hst);
    if (f.petKind && f.petOff <= F.t && !e.stealth && !f.stealth && !f.flee && F.t >= f.pet && !sf) { f.pet = F.t + f.C.pet[0]; hurt(F, f, e, f.C.pet[1] * (f.T.petdmg || 1) * (f.R.petdmg || 1) * mul(f, 'pet') * ({wolf:1, cat:1.25, bear:.75, spellhound:.9, succubus:1.2, voidguard:.7, imp:1}[f.petKind] || 1), 'pet', {direct:false, school:f.petKind === 'imp' ? 'fire' : 'physical'}); }
    // Intercept the primary on approach, separately from Growl on a second foe.
    if (f.soloField && f.cls==='hunter' && f.petKind && f.petOff<=F.t && !f.flee &&
        e.mob && !e.running && !hard(e) && !e.au.growl && !(f.cd.petGuard>F.t) &&
        dist(f,e)>=10 && dist(f,e)<=21) {
      f.cd.petGuard=F.t+15;
      e.mx=e.mz=0;
      aura(F,e,'growl',{dur:4,bad:1,by:f.side,m:{noswing:1}});
    }
    if (F.foes && (f.petKind === 'wolf' || f.petKind === 'bear' || f.petKind === 'voidguard') && f.petOff <= F.t && !f.stealth && F.t >= (f.growlAt || 0)) growl(F, f);
    const anchor=F.terrainAnchor,ground=globalThis.WI?.hollows;
    const x0=f.x,z0=f.z;
    walk(F, f, e);
    if(F.deck){
      // Rails stop the body. Count actual running effort against the rail
      // for escape, since neither ship has a 45-yard straightaway.
      if(f.flee&&!f.push&&!hard(f))f.retreat=(f.retreat||0)+Math.min(hypot(f.x-x0,f.z-z0),runSpeed(f)*STEP*1.3);
      deckLimit(F.deck,f);
    }
    if(anchor&&ground&&(x0!==f.x||z0!==f.z)&&
      !ground.step(anchor.at,anchor.x+x0*.9144,anchor.z+z0*.9144,anchor.x+f.x*.9144,anchor.z+f.z*.9144)){
      f.x=x0;f.z=z0;
    }
  }
  if (F.foes) return settle(F);
  if (F.a.hp <= 0 || F.b.hp <= 0) { F.over = F.a.hp <= 0 && F.b.hp <= 0 ? 'both' : F.a.hp <= 0 ? 'b' : 'a'; F.how = 'death'; say(F, F.a.hp <= 0 ? F.a : F.b, 'death', {}); }
  else { for (const f of Q) if (f.flee && (F.deck?f.retreat:dist(F.a, F.b)) > ESCAPE) { F.over = f === F.a ? 'b' : 'a'; F.how = 'escaped'; say(F, f, 'escaped', {}); return F; } if (F.t > 180) { F.over = 'both'; F.how = 'time'; } }
  return F;
};
// ---------------------------------------------------------------- creatures and packs
const MOB = { // hp and dps are for a creature equal to a level 41 player. speed: seconds between swings. runs: flees for help when badly hurt
  beast:{kind:'beast', hp:1190, dps:70, speed:1.9, kit:['mviciousbite'], tags:['melee', 'phys']}, brute:{kind:'humanoid', hp:1380, dps:63, speed:2.4, kit:['mgash', 'mstun'], runs:1, tags:['melee', 'phys']}, caster:{kind:'humanoid', hp:950, dps:42, speed:2.4, kit:['mshadebolt', 'mcurse'], far:22, runs:1, tags:['caster']},
  healer:{kind:'humanoid', hp:1000, dps:35, speed:2.4, kit:['mheal', 'mshadebolt'], far:22, runs:1, tags:['caster', 'healer']}, venom:{kind:'beast', hp:1080, dps:52, speed:2, kit:['msnakevenom', 'mweb'], tags:['melee', 'phys']}, undead:{kind:'undead', hp:1350, dps:70, speed:2.3, kit:['mcurse', 'mwildfrenzy'], tags:['melee', 'phys']},
};
const mob = (type, o = {}) => {
  const M = MOB[type], p = o.power || 1, lead = !!o.leader, big = lead ? 2 : o.elite ? 2.4 : 1, max = Math.round(M.hp * p * big), C = {hp:max, gcd:1.5, res:'Mana', start:100, regen:3, swing:[M.speed, M.dps * M.speed], ranged:0};
  return {mob:type, ...(Number.isInteger(o.spawnId) && o.spawnId > 1000 && {spawnId:o.spawnId}), kind:o.kind || M.kind, tags:lead ? [...M.tags, 'caster', 'leader'] : M.tags, elite:!!o.elite || lead, leader:lead, cls:'mob', spec:0, race:null, R:{}, T:{}, U:[1, 1, 1], n:o.n || type, level:o.level || 41, C, p:p * (lead ? 1.1 : o.elite ? 1.5 : 1), max, hp:o.hp > 0 && o.hp < 1 ? Math.max(1, Math.round(max * o.hp)) : max, res:100, mana:100, energy:0, rage:0, resName:'Mana', cp:0, kit:[...(lead ? ['mcrush'] : []), ...M.kit], bag:{}, slots:[], petKind:null, petOff:0, far:lead ? 0 : M.far || 0, runs:!!M.runs && !o.elite && !lead,
    opener:[], loop:[], react:[], rules:[], open:0, ptr:0, ctl:'mob', skill:'away', touched:-99, ranged:false, form:null, board:false, x:0, z:0, yaw:0, mx:0, mz:0, push:null, hold:false, guard:false, block:0, stealth:false, comb:-99, au:{}, dr:{}, lock:{}, win:{}, next:null, gcd:0, gcdLen:1.5, cd:{}, cast:null, wind:null, want:null, stun:0, root:0, slow:0, slowBy:0, shield:0, swing:0, shot:0, pet:1e9, still:0, flow:0, flee:false, brain:{}, arm:null, say:0, ...(Number.isFinite(o.x) && Number.isFinite(o.z) ? {spot:{x:o.x, z:o.z}} : {})};
};
const FULL = 5; // creatures and players against you at once, arrivals included
const hunt = (a, pack, seed = 1, o = {}) => { // side a is always the player the creatures are after
  const list = pack.slice(0, FULL), F = start(a, list[0], seed); a.z = 0; a.yaw = 0; F.foes = []; F.coming = []; F.past = []; F.cues = (o.cues || []).map(x => ({at:x.at, from:x.from})).sort((p, q) => p.at - q.at); F.qn = 0; F.help = (o.help || []).slice(0, FULL); F.adds = (o.adds || []).map(x => ({...x})).sort((p, q) => p.at - q.at); F.n = 0;
  a.soloField = !o.ally && pack.every(m=>m.mob);
  a.fieldHealer = a.soloField && ({paladin:[0], priest:[0,1], druid:[2], shaman:[2]})[a.cls]?.includes(a.spec);
  if (o.ally) {
    if (o.party?.chapter!=='company' && (a.cls !== 'warrior' || o.ally.cls !== 'priest') || pack.some(m => !m.mob)) throw Error('A party hunt needs a warrior, a priest and creatures.');
    const p = F.ally = o.ally;
    p.side = 'p'; p.x = -3; p.z = -5;
    F.selected = o.party?.selected === 'p' ? 'p' : o.party?.selected === null ? null : 'a';
    F.fixed = o.party?.fixed ? F.selected || 'a' : null;
    F.chapter = o.party?.chapter === 'chapel' ? 'chapel' : 'road';
    p.bag = a.bag;
  }
  if (!F.ally && o.party) F.chapter = 'road';
  if(o.party?.chapter==='company'){
    F.story=!!o.party.story;
    F.focusRunner=o.party.focus===1;
    F.assistCaptain=o.party.focus===2;
    if(F.story&&list[1]?.mob==='healer'){
      list[1].whistler=true;
      list[1].runs=false;
    }
  }
  list.forEach((m, i) => { put(F, m, a.stealth ? 9 : 22 + i * 1.5, (i - (list.length - 1) / 2) * .35); if (m.spot) { m.x = m.ox = m.spot.x; m.z = m.oz = m.spot.z; m.yaw = wrap(atan2(-m.x, -m.z)); } }); F.b = F.foes[0]; if(F.b.spot)a.yaw=wrap(atan2(F.b.x-a.x,F.b.z-a.z)); if (F.ally) F.ally.focus = F.b.side; return F;
};
// The road selects one legal pull, never a consumable, charge, or conditional
// finisher. Prefer reliable single-target attacks over breaking nearby control.
const OPENERS = {
  paladin:['sacredjolt','swiftverdict'],
  hunter:['arcane','longshot','steadyshot','snakebitearrow','dazingshot'],
  priest:['mindspike','smite','pain'],
  shaman:['whirlpoolbolt','frost','bolt','flame'],
  mage:['arcanesurge','fireball','icebolt','greatfireball','fireburst','iciclespear'],
  warlock:['burnash','shadow','setablaze','creepingrot'],
  druid:['moonbeam','fallingstar','natureanger']
};
const openingOptions = (cls, spec = 0, resources = 100, tal, level = 41, cd = {}) => {
  if (!own(OPENERS, cls) || !Number.isInteger(spec) || !CLASS[cls].specs[spec]) return [];
  const known = learned(cls,spec,level);
  // Each specialization should lead with its signature school when possible.
  const preferred = cls === 'mage' && ['arcanesurge','fireball','icebolt'][spec];
  const order = preferred ? [preferred,...OPENERS[cls].filter(k => k !== preferred)] : OPENERS[cls];
  return order.filter(k => known.includes(k) && !(cd[A[k].group||k]>0) && A[k].cost <= Math.round(resources ?? 100))
    .map(ability => ({ability,min:A[ability].range[0],max:reachOf({tal},A[ability])}));
};
const weaponShot = (F, f, e, haste) => {
  const [speed, damage] = f.C.shot || CLASS.hunter.shot;
  f.shot = F.t + speed / haste;
  say(F, f, 'use', {ab:'shot'});
  hurt(F, f, e, damage, 'shot', {shot:1, swing:1});
};
// Applied once from the authorized hunt specification, before either side
// advances. No second input or separate damage roll is needed for a replay.
const openHunt = (F, opening) => {
  const f = F.a, e = F.b, k = opening?.ability;
  if (!k || F.t !== 0 || F.opening || F.over || F.ally || !F.foes || !e.mob || !e.spot ||
      e.hp <= 0 || f.hp <= 0 || f.flee || f.gcd > 0 || f.cast || f.wind) return false;
  if (k === 'weapon') {
    // Gear is checked by the road. This one shot does not grant a hunter's
    // repeating attack to anyone who happened to equip a ranged weapon.
    if (f.shot > 0 || hard(f) || flag(f,'frozen') || has(f,'disarm') || e.stealth ||
        !facing(f,e,1.5) || dist(f,e) < 8 || dist(f,e) > 38) return false;
    reveal(F,f);
    f.gcd = f.gcdLen;
    say(F,f,'gcd',{ab:'shot',sec:f.gcdLen});
    weaponShot(F,f,e,mul(f,'haste') * (f.R.haste || 1));
  } else if (!OPENERS[f.cls]?.includes(k) || !fire(F,f,k,e)) return false;
  F.opening = k;
  f.touched = 0;
  return true;
};
const put = (F, m, d, dir) => { const player = !m.mob; m.i = F.n++; if (F.ally) { m.aim = 'a'; m.threat = {a:120, p:0}; } m.side = player ? 'b' : 'b' + (m.i + 1); m.x = F.a.x + sin(dir) * d; m.z = F.a.z + cos(dir) * d; m.ox = m.x; m.oz = m.z; m.yaw = wrap(dir + PI); m.gcd = player ? 0 : F.t + .5 + rnd(F) * 1.5; m.thinkAt = F.t; F.foes.push(m); return m; };
// A cue: a sound and a shape at the edge of the clearing, `sec` before something may come. It says nothing about what is coming and never touches the dice,
// so a creature, a player and a false alarm can't be told apart until somebody acts. dir: an angle round the player.
const cue = (F, o = {}) => {
  if (!F.foes || F.over || F.coming.length >= 8) return false; const id = typeof o.id === 'string' && /^\w{1,16}$/.test(o.id) ? o.id : 'q' + (++F.qn); if (F.coming.some(c => c.id === id)) return false;
  const sec = o.sec === undefined ? 2 : Math.max(0, Math.min(10, +o.sec || 0)), dir = typeof o.dir === 'number' && Number.isFinite(o.dir) ? wrap(o.dir) : (Math.imul(F.s ^ Math.imul(F.coming.length + Math.round(F.t * 20) + 1, 2654435761), 1540483477) >>> 0) / 4294967296 * TAU - PI;
  F.coming.push({id, at:F.t + sec, dir, x:F.a.x + sin(dir) * 22, z:F.a.z + cos(dir) * 22, m:null}); const c = F.coming[F.coming.length - 1]; F.log.push({t:Math.round(F.t * 100) / 100, who:'b', k:'cue', id, x:c.x, z:c.z, end:c.at}); return id;
};
const full = F => up(F).length + F.coming.filter(c => c.m).length >= FULL;
// This creature is already visible in the same field as the hunt. Its spot
// uses the hunt origin, even if the hero has moved since combat began.
const contact = (F, m) => {
  if (!F?.foes || F.over || !(F.a?.hp > 0) || F.ally?.hp <= 0 || !own(MOB, m?.mob) ||
      m.cls !== 'mob' || !Number.isFinite(m.hp) || !(m.hp > 0 && m.hp <= m.max) ||
      m.side != null || m.gone || m.lost || !Number.isFinite(m.spot?.x) || !Number.isFinite(m.spot?.z) ||
      full(F) || F.coming.some(c => c.m === m || m.spawnId && c.m?.spawnId === m.spawnId) ||
      m.spawnId && F.foes.some(f => f.spawnId === m.spawnId)) return false;
  put(F, m, 0, 0);
  m.x = m.ox = m.spot.x; m.z = m.oz = m.spot.z;
  m.yaw = wrap(bearing(m, F.a)); m.comb = F.t; m.stealth = false;
  say(F, m, 'join', {n:m.n, type:m.mob});
  if (F.b.hp <= 0) aim(F, m);
  return true;
};
// Someone else joins: a creature from mob(), or an enemy player from make() with ambush for an opener from stealth. Returns the cue's id, or false if there is no room.
// With cue:id they arrive now, at that cue's place, even if it ended up to 3 seconds ago. Without it a new cue starts and they come when it ends. m null: a false alarm. salt: a number from the server, stirred into the dice.
const join = (F, m, o = {}) => {
  if (!F.foes || F.over || F.ally && m && !m.mob || m && full(F) || m && !m.mob && (at(F, 'b') || F.coming.some(c => c.m && !c.m.mob))) return false; const was = o.cue && [...F.coming, ...F.past].find(c => c.id === o.cue && !c.m); if (o.cue && !was) return false;
  if (o.salt !== undefined) F.s = (Math.imul(F.s ^ o.salt, 1540483477) >>> 0) || 1; if (was && !m) return false; if (was) { enter(F, was, m); return was.id; }
  const id = cue(F, {dir:o.dir === undefined ? o.from : o.dir, sec:o.tell}); if (id) F.coming[F.coming.length - 1].m = m; return id;
};
// Turn to look at a cue. Whoever is looking the right way when it ends can't be taken by surprise. Until then you can't strike what is behind you.
const face = (F, side, id, automatic = false) => {
  const c = F.foes && F.coming.find(x => x.id === id);
  if (!c || F.over || side !== 'a' && side !== 'p') return false;
  const f = automatic ? at(F, side) : live(F, side);
  if (!f) return false;
  f.look = {x:c.x, z:c.z, end:c.at + .15}; say(F, f, 'faced', {id}); return true; };
const seenIt = (F, c) => facing(F.a, c, 1) && !hard(F.a);
const enter = (F, c, m) => { // the cue is over and they are here
  const i = F.coming.indexOf(c), late = i < 0, ready = late ? c.ready : seenIt(F, c), hide = m.stealth && !ready, k = hide ? .6 : .1; if (!late) F.coming.splice(i, 1); else F.past.splice(F.past.indexOf(c), 1);
  if(!m.mob)for(const key of Object.keys(m.cd))m.cd[key]+=F.t;
  put(F, m, 20, c.dir); m.x = m.ox = c.x + (F.a.x - c.x) * k; m.z = m.oz = c.z + (F.a.z - c.z) * k; if (hide) { m.sneakAt = F.t; m.cue = c.id; if (!late) quiet(F, c); return; }
  const denied = m.stealth; m.stealth = false; m.comb = F.t; say(F, m, 'join', {cue:c.id, n:m.n, type:m.mob || 'player', ...(denied ? {denied:1} : {})}); if (F.b.hp <= 0) aim(F, m);
};
const quiet = (F, c) => F.log.push({t:Math.round(F.t * 100) / 100, who:'b', k:'cueEnd', id:c.id});
const arrive = F => {
  while (F.adds.length && F.adds[0].at <= F.t + 2) { const x = F.adds.shift(); join(F, x.mob, {dir:x.from}); } while (F.cues.length && F.cues[0].at <= F.t + 2) cue(F, {dir:F.cues.shift().from}); if (F.past.length) F.past = F.past.filter(c => c.at > F.t - 3);
  for (const c of F.coming.slice()) if (c.at <= F.t) { if (c.m) enter(F, c, c.m); else { c.ready = seenIt(F, c); F.coming.splice(F.coming.indexOf(c), 1); F.past.push(c); quiet(F, c); } }
};
const aim = (F, m, f = F.a) => {
  if (other(F, f) === m) return;
  if (f === F.a) F.b = m; else f.focus = m.side;
  f.cp = 0; say(F, f, 'target', {on:m.side});
};
const target = (F, side, id) => { // no id: the next one along
  const f = control(F, side);
  if (!f || !hero(F, f) || !F.foes || F.over) return false;
  const L = up(F).filter(m => !m.stealth); if (!L.length) return false;
  const m = id ? L.find(x => x.side === id) : L[(L.indexOf(other(F, f)) + 1) % L.length];
  if (!m) return false;
  live(F, side); aim(F, m, f); return true;
};
// A hunter's pet or a voidguard keeps one creature you aren't fighting busy. It goes on while you run.
const HOLD = 5, GROWL = 18, growl = (F, f) => { const m = up(F).filter(x => x.mob && !x.leader && !x.running && !hard(x) && (x !== F.b || f.flee) && dist(f, x) < 24).sort((p, q) => dist(f, p) - dist(f, q))[0]; if (!m) return; f.growlAt = F.t + (f.petKind === 'bear' ? 12 : GROWL); stopCast(F, m, 'growl'); aura(F, m, 'growl', {dur:HOLD, bad:1, by:f.side, m:{noswing:1}}); };
const LEASH = 40;
const settle = F => {
  const a = F.a, out = m => { m.gone = m.lost = 1; m.last = m.hp; m.hp = 0; m.cast = m.want = null; say(F, m, 'gaveUp', {}); };
  for (const m of F.foes) if (m.hp <= 0 && !m.gone) { m.gone = 1; m.died = F.t; m.cast = m.wind = m.want = null; m.au = {}; sync(F, m); say(F, m, 'death', {}); } else if (m.hp > 0 && (m.mob ? !m.running && hypot(m.x - m.ox, m.z - m.oz) > LEASH && dist(a, m) > 3 && (!F.ally || dist(F.ally, m) > 3) : (a.flee || m.flee) && dist(a, m) > ESCAPE)) out(m);
  const L = up(F), more = F.coming.length || !a.flee && F.adds.some(x => x.at < F.t + 1), rival = at(F, 'b'); const fallen = a.hp <= 0 ? a : F.ally && F.ally.hp <= 0 ? F.ally : null;
  if (fallen) { F.over = 'b'; F.how = 'death'; say(F, fallen, 'death', {}); return F; }
  if (F.ally && L.length && other(F, F.ally).hp <= 0) aim(F, L[0], F.ally);
  if (!L.length && !more) { if (a.flee) { F.over = 'b'; F.how = rival && rival.lost ? 'escaped' : 'clear'; say(F, a, 'escaped', {}); } else { F.over = 'a'; F.how = 'death'; } } else if (F.t > 300) { F.over = 'both'; F.how = 'time'; } else if (F.b.hp <= 0 || F.b.stealth) { const v = L.filter(m => !m.stealth).sort((p, q) => !!soft(p) - !!soft(q) || dist(a, p) - dist(a, q))[0]; if (v) aim(F, v); }
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const p = L[i], q = L[j], d = dist(p, q); if (d < 1.8 && p.mob && q.mob) { const ux = d > .01 ? (q.x - p.x) / d : sin(j), uz = d > .01 ? (q.z - p.z) / d : cos(j), v = (1.8 - d) * .2; if (!hard(p)) { p.x -= ux * v; p.z -= uz * v; } if (!hard(q)) { q.x += ux * v; q.z += uz * v; } } }
  return F;
};
// The outcome in numbers. how: win, death, clear (outran creatures, costs nothing), dropped (ran from a player, so the bag is lost) or time. kills are places in the order they joined, the first pack first.
const result = (F, side = 'a') => { const f = at(F, side), e = F.foes ? F.foes : [other(F, f)], win = F.over === side; return {win, cd:cooldowns(F,f), how:F.over === 'both' ? 'time' : win ? 'win' : F.how === 'escaped' ? 'dropped' : F.how, hp:Math.max(0, f.hp) / f.max, res:(f.C.shapes ? f.mana : f.res) / 100, kills:side === 'a' ? F.foes ? e.filter(m => m.hp <= 0 && !m.lost).map(m => m.i) : win ? [0] : [] : win ? ['a'] : [], left:F.foes ? e.filter(m => m.lost).map(m => m.i) : [], by:side === 'a' && F.over === 'b' ? F.a.lastHit || null : null, secs:Math.round(F.t * 10) / 10, used:{...F.used[side]}, ...(F.ally && {ally:{hp:Math.max(0, F.ally.hp) / F.ally.max, res:F.ally.res / 100}, fallen:F.a.hp <= 0 ? 'a' : F.ally.hp <= 0 ? 'p' : null})}; };
// A fight is plain data. After JSON.parse, the current target has to be the same object as the one in the pack again.
const save = F => JSON.stringify({...F, b:F.foes ? F.b.side : F.b});
const load = t => {
  const F = JSON.parse(t);
  if (F.foes) {
    F.b = F.foes.find(m => m.side === F.b) || F.foes[0];
    // Earlier hunt saves attached the enemy focus even to a self-only heal.
    if (!F.ally && F.a.cast && A[F.a.cast.k]?.me) F.a.cast.on = F.a.side;
  }
  if (F.ally) F.ally.bag = F.a.bag;
  for (const f of [F.a, ...(F.ally ? [F.ally] : []), ...(F.foes || [F.b]), ...(F.coming || []).map(c => c.m).filter(Boolean)]) if (CLASS[f.cls]) { f.C = CLASS[f.cls]; f.tal ||= {}; }
  return F;
};
const mobHeal = (F, m, k) => {
  if(m.whistler){
    const boss=F.foes[0];
    if(boss.hp>0&&dist(m,boss)<30)mend(F,boss,A[k].heal*m.p,k,m);
    return;
  }
  const L = F.foes.filter(x => accepts(F, m, A[k], x) && x.hp > 0 && dist(m, x) < 30).sort((p, q) => p.hp / p.max - q.hp / q.max)[0]; if (L) mend(F, L, A[k].heal * m.p, k); };
const mobThink = (F, m) => { // twice a second, not every step
  const a = other(F, m), d = dist(m, a), t = F.t;
  if (hard(m)) { m.mx = m.mz = 0; if (m.call) m.call = 0; return; }
  if (m.running && (d > 17 || t > m.running || m.call)) m.thinkAt = t;
  if (t < m.thinkAt) return;
  m.thinkAt = t + .5; m.mx = m.mz = 0;
  if (m.runs && !m.ran && m.hp / m.max < .2 && !m.running) { m.running = t + 7; stopCast(F, m, 'flee'); say(F, m, 'run', {}); }
  if (m.running) {
    if (!m.call && d <= 17 && t <= m.running) { m.mz = -1; return; }
    // In the loaned expedition a runner must complete the shout. Death stops it,
    // a stun breaks it, and the enemy is stationary and visible during the call.
    if (F.chapter && F.help.length && (m.call || d > 13)) {
      if (!m.call) { m.call = t + 2.2; say(F, m, 'call', {end:m.call}); }
      if (t < m.call) return;
    }
    m.running = 0; m.ran = 1;
    if ((m.call || d > 13) && F.help.length) {
      say(F, m, 'help', {}); join(F, F.help.shift(), {dir:bearing(a, m)});
      if ((F.chapter === 'chapel'||F.story) && F.help.length) join(F, F.help.shift(), {dir:bearing(a, m) + .27});
    }
    if (m.call) m.call = 0;
  }
  if (a.stealth || m.au.growl) return; const shut = has(m, 'silence') || Object.values(m.lock).some(x => x > t), far = m.far && !shut ? m.far : 0; if (!m.cast) m.mz = far ? d > far ? 1 : 0 : d > 2.4 ? 1 : 0;
  if (m.cast || m.gcd > t || t < m.say) return;
  // Save the opening cast for the first wound instead of queuing a bolt.
  if(m.whistler&&F.foes[0].hp>=F.foes[0].max*.85)return;
  for (const k of m.kit) {
    const b=A[k];
    if(k==='mheal'){
      const boss=F.foes[0];
      if(m.whistler ? boss.hp<=0||dist(m,boss)>=30
        : !F.foes.some(x=>x.mob&&x.hp>0&&x.hp/x.max<.6&&dist(m,x)<30))continue;
    }
    if (k === 'mwildfrenzy' && m.hp / m.max > .4 || k === 'mstun' && a.flee || b.foe && a.au[k]) continue;
    if (fire(F, m, k)) {
      if (b.cast) m.mz = 0;
      m.say = t + 1 + rnd(F) * 2;
      break;
    }
  }
};
const activeSigil = f => f.au.sigilvirtue || f.au.sigilauthority || f.au.sigiljustice;
function coat(F, f, e, k) {
  if (blockedKind(e, {kind:'poison'}) || !e.hp || has(f, 'disarm')) return;
  if (k === 'shiv' && f.tal.n_5139) f.venom = F.t + 6;
  if (k !== 'shiv' && rnd(F) >= .2 + .02 * (f.tal.n_5137 || 0)) return;
  const id = f.poison + 'poison', effect = {dur:8, bad:1, by:f.side, kind:'poison', coating:1};
  const power = 68 * (1 + .04 * (f.tal.n_5136 || 0) + (f.venom > F.t ? .2 : 0));
  if (f.poison === 'deadly') {
    effect.n = Math.min(5, (e.au[id]?.n || 0) + 1);
    effect.dot = {tick:e.au[id]?.dot.tick ?? F.t + 1, per:power * .18 * effect.n, school:'nature'};
  } else if (f.poison === 'hobbling') {
    if (immune(e, null, 'slow')) return;
    effect.slow = .5;
  } else {
    if (f.poison === 'wound') effect.wound = .5;
    hurt(F, f, e, power * (effect.wound ? .4 : 1), id, {direct:false, school:'nature'});
  }
  aura(F, e, id, effect);
}
function martialHit(F, f, e, k, amt, crit) {
  if (f.cls === 'rogue' && k !== 'eyejab') coat(F, f, e, k);
  if (f.cls === 'warrior') {
    if (k === 'triumphantblow') mend(F, f, f.max * .1, k);
    if (f.au.wildswings) {
      f.res = Math.min(100, f.res + 5);
      if (--f.au.wildswings.left <= 0) lose(F, f, 'wildswings', 'used');
    }
    if (f.au.rainofblows && k === 'swing' && --f.au.rainofblows.left <= 0) lose(F, f, 'rainofblows', 'used');
    if (crit && f.spec === 1) aura(F, f, 'rainofblows', {dur:12, left:3, m:{haste:1.3}});
    if (crit && f.spec === 0 && !blockedKind(e, {bleed:1})) aura(F, e, 'bleedingwounds', {dur:12, bad:1, by:f.side, bleed:1, dot:{per:7.5, tick:e.au.bleedingwounds?.dot.tick ?? F.t + 1}});
    if (k === 'bloodluststrike') { f.drink = 3; aura(F, f, k, {dur:4, m:{spd:1.15}}); }
    else if (f.drink > 0) { f.drink--; mend(F, f, f.max * .01, 'bloodluststrike'); }
  }
  if (F.foes && f === F.a && (f.au.stormblades || f.sweeps > 0) && !A[k]?.aoe) {
    const other = foesNear(F, f, REACH).find(x => x !== e && !soft(x));
    if (other) { hurt(F, f, other, amt, f.sweeps ? 'cleave' : 'stormblades', {direct:false}); if (f.sweeps) f.sweeps--; }
  }
  const seal = activeSigil(f);
  if (seal && f.tal.n_5081) seal.n = Math.min(3, (seal.n || 0) + 1);
}
const onHit = (F, f, e, w) => { const s = add(f, 'onhit'), p = add(f, 'proc'), j = add(f, 'stunhit'); if (s) hurt(F, f, e, s, 'sigilvirtue', {direct:false, school:'holy'}); if (p && rnd(F) < .35) hurt(F, f, e, p, 'sigilauthority', {direct:false, school:'holy'}); if (j && rnd(F) < j) cc(F, f, e, 'sigiljusticestun', 'stun', 2, 'proc'); if (f.T.galerage && rnd(F) < f.T.galerage) { hurt(F, f, e, w * 1.1, 'galerage'); hurt(F, f, e, w * 1.1, 'galerage'); } };

// ---------------------------------------------------------------- what a rule may ask. f is me, e is the enemy, v is the rule's number
const KICKS = {warrior:['pommelstrike', 'shieldbutt'], rogue:['kick'], mage:['counter'], shaman:['earth'], priest:['silence'], warlock:['sealmagic'], druid:['leap']};
const cast = e => e.cast && A[e.cast.k];
const IF = {
  piloted:{t:'I am controlling the fight', f:(F,f)=>!isAway(F,f)},
  always:{t:'any time', f:() => true}, pack:{t:'enemies against me, at least', f:(F, f, e, v) => (F.foes ? up(F).length : 1) >= v}, runner:{t:'someone is running for help', f:F => !!F.foes && F.foes.some(m => m.running && m.hp > 0)}, rival:{t:'an enemy player has joined', f:F => !!F.foes && !!at(F, 'b') && at(F, 'b').hp > 0 && !at(F, 'b').stealth}, early:{t:'the fight just started', f:F => F.t < 3},
  meLow:{t:'my health is under', u:'%', f:(F, f, e, v) => f.hp / f.max * 100 < v}, meHigh:{t:'my health is over', u:'%', f:(F, f, e, v) => f.hp / f.max * 100 > v}, foeLow:{t:'enemy health is under', u:'%', f:(F, f, e, v) => e.hp / e.max * 100 < v}, foeHigh:{t:'enemy health is over', u:'%', f:(F, f, e, v) => e.hp / e.max * 100 > v},
  stunned:{t:"I'm stunned", f:(F, f) => !!has(f, 'stun')}, longStun:{t:"I'm stunned for longer than", u:'s', f:(F, f, e, v) => { const h = has(f, 'stun'); return !!h && h.end - F.t > v; }}, feared:{t:"I'm feared, charmed or asleep", f:(F, f) => !!(has(f, 'fear') || has(f, 'charm') || has(f, 'sleep'))}, sheeped:{t:"I'm polymorphed, sapped, trapped or blinded", f:(F, f) => !!(has(f, 'turnsheep') || has(f, 'incap') || has(f, 'blind'))}, longCC:{t:"I can't act for longer than", u:'s', f:(F, f, e, v) => { const h = hard(f); return !!h && h.end - F.t > v; }},
  rooted:{t:"I'm rooted", f:(F, f) => !!has(f, 'root')}, held:{t:"I'm slowed or rooted", f:(F, f) => !!(has(f, 'root') || slowed(f))}, silenced:{t:"I'm silenced", f:(F, f) => !!has(f, 'silence')},
  meMagic:{t:'I have a magic debuff', f:(F, f) => bad(f, 'magic')}, meCurse:{t:'I have a curse', f:(F, f) => bad(f, 'curse')}, mePoison:{t:"I'm poisoned", f:(F, f) => bad(f, 'poison')}, meDots:{t:'damage over time on me, at least', f:(F, f, e, v) => Object.values(f.au).filter(x => x.bad && x.dot).length >= v}, meBleed:{t:"I'm bleeding", f:(F, f) => Object.values(f.au).some(x => x.bleed)},
  whirlpoolReady:{t:'I have five Whirlpool charges', f:(F, f) => f.au.whirlpool?.n === 5},
  foeCasting:{t:'enemy is casting', f:(F, f, e) => !!cast(e)}, foeControl:{t:'enemy is casting crowd control', f:(F, f, e) => !!(cast(e) && cast(e).cc)}, foeHealing:{t:'enemy is casting a heal', f:(F, f, e) => !!(cast(e) && cast(e).me && (cast(e).heal || cast(e).hot))}, foeHeavy:{t:'a big hit is coming', f:(F, f, e) => !!(e.wind || cast(e) && (cast(e).dmg >= 350 || cast(e).pct))}, foeSchool:{t:'enemy is casting', u:'school', f:(F, f, e, v) => !!cast(e) && cast(e).school === ['fire', 'frost', 'shadow', 'nature', 'arcane', 'holy'][v]},
  foeStunned:{t:"enemy can't act", f:(F, f, e) => !!hard(e)}, foeSoft:{t:'enemy is in crowd control that damage breaks', f:(F, f, e) => !!soft(e)}, foeHeld:{t:'enemy is rooted', f:(F, f, e) => !!has(e, 'root')}, foeFree:{t:'enemy is free to act', f:(F, f, e) => !hard(e)}, foeNotSlow:{t:"enemy isn't slowed", f:(F, f, e) => !slowed(e) && !has(e, 'root')}, foeClean:{t:'nothing on the enemy would break it', f:(F, f, e) => !bleeding(e)},
  foeBuff:{t:'enemy has a magic buff', f:(F, f, e) => Object.values(e.au).some(x => !x.bad && x.kind === 'magic')}, foeShield:{t:'enemy is shielded', f:(F, f, e) => e.shield > 60}, foeBurst:{t:'enemy has a damage cooldown up', f:(F, f, e) => mul(e, 'out') * mul(e, 'outPhys') * mul(e, 'outMagic') * mul(e, 'haste') > 1.17 || add(e, 'crit') > .2}, foeGone:{t:'enemy has vanished', f:(F, f, e) => e.stealth && F.t > 1}, foeKick:{t:'their interrupt is ready', f:(F, f, e) => (KICKS[e.cls] || []).some(k => e.kit.includes(k) && !(e.cd[k] > F.t) && !(e.cd[A[k].group] > F.t))},
  foeMana:{t:'enemy mana is under', u:'%', f:(F, f, e, v) => e.resName === 'Mana' && e.res < v}, manaLow:{t:'my mana is under', u:'%', f:(F, f, e, v) => (f.C.shapes ? f.mana : f.res) < v}, resHigh:{t:'my rage or energy is over', f:(F, f, e, v) => f.res >= v},
  close:{t:'enemy is close', f:(F, f, e) => dist(f, e) <= REACH + 1}, near:{t:'enemy is within', u:'yd', f:(F, f, e, v) => dist(f, e) <= v}, farther:{t:'enemy is farther than', u:'yd', f:(F, f, e, v) => dist(f, e) > v}, cp:{t:'combo points at least', f:(F, f, e, v) => f.cp >= v}, noShield:{t:'my shield is down', f:(F, f) => f.shield <= 0}, noBleed:{t:"enemy isn't bleeding", f:(F, f, e) => !e.au.gash}, foeBear:{t:'enemy is a bear', f:(F, f, e) => e.form === 'bear'}, inBear:{t:"I'm a bear", f:(F, f) => f.form === 'bear'}, inForm:{t:"I'm in a form", f:(F, f) => !!f.form}, burstUp:{t:'my damage cooldown is up', f:(F, f) => !!f.next || mul(f, 'out') * mul(f, 'outMagic') > 1.15}, hidden:{t:"I'm hidden", f:(F, f) => f.stealth},
};
const bad = (f, kind) => Object.values(f.au).some(x => x.bad && x.kind === kind);
const HIDE = k => k.startsWith('foe') && k !== 'foeGone' || ['close', 'near', 'farther', 'noBleed'].includes(k); // says something about where or how the enemy is
const ask = (F, f, e, k, n) => { const no = k[0] === '!', i = no ? k.slice(1) : k; return e.stealth && HIDE(i) && !f.stealth ? false : IF[i].f(F, f, e, n) !== no; };
const GROUP = {melee:['warrior', 'paladin', 'rogue', 'druid', 'shaman'], caster:['mage', 'warlock', 'priest', 'shaman', 'druid'], healer:['priest', 'paladin', 'shaman', 'druid'], sneaks:['rogue', 'druid'], phys:['warrior', 'rogue', 'hunter', 'druid', 'paladin']};
const against = (vs, e) => !vs || vs.some(v => v === e.cls || e.tags && e.tags.includes(v) || (GROUP[v] || []).includes(e.cls));
const test = (F, f, e, r) => against(r.vs, e) && (!r.if || ask(F, f, e, r.if, r.n)) && (!r.and || ask(F, f, e, r.and, r.m));

// ---------------------------------------------------------------- the decision trees
// [ability, when (all must hold; ! means not, :n is the number), against whom ('' for anyone), why; {id} is an ability's name]. The first that fits is pressed.
const TREE = {
  any:[
    ['refusefall', 'longStun:1.2', '', '{refusefall} ends a stun and saves the {warmedallion} for a Fear or {turnsheep}'],
    ['breakfree', 'feared,longCC:1.2', '', '{breakfree} ends Fear, charm and sleep, so the {warmedallion} is kept for stuns'],
    ['potionloosening', 'longStun:2.5,meLow:60', '', '{potionloosening} ends a long stun and stops the next one'],
    ['warmedallion', 'longStun:2.2,meLow:75', '', 'Trinket the long stun they mean to kill you in, not the opener'],
    ['warmedallion', 'feared,longCC:3', '', 'A full Fear is free damage and free casts for them'],
    ['warmedallion', 'sheeped,longCC:3.5,meLow:70', '', '{turnsheep}, {knockout} or {blind} while hurt means they heal or set up the kill'],
    ['escape', 'rooted', '', '{escape} ends a root or slow so a kiter can be caught, or an attacker escaped'],
    ['hexbreaker', 'meCurse', '', '{hexbreaker} removes the curse and softens the spells behind it'], ['stoneskin', 'mePoison', 'rogue hunter', '{stoneskin} strips poisons and shrugs off new ones'], ['stoneskin', 'meBleed,meDots:2', 'warrior rogue druid', '{stoneskin} ends bleeds'],
    ['heal', 'meLow:35', '', '{heal} before the next burst can finish you'], ['stone', 'meLow:45', '', '{stone} has its own cooldown, so use it before the potion'],
    ['unboundpotion', 'foeHigh:60,near:12', 'rogue paladin', '{unboundpotion} shuts off {gutpunch} and {hammer}'], ['lip', 'meLow:40,close', 'phys', '{lip} stops all weapon damage'], ['restore', 'meDots:3', 'warlock priest', '{restore} clears a full set of damage over time'], ['shadowpot', 'meLow:70', 'warlock priest', 'Soak the shadow damage they rely on'], ['frostpot', 'meLow:70', 'mage', 'Soak frost damage'], ['naturepot', 'meLow:70', 'shaman druid', 'Soak nature damage'], ['swift', 'held,farther:12', 'mage hunter', 'Catch a kiter'],
    ['firemirror', 'foeSchool:0', 'mage warlock', 'Send the fire spell back'], ['frostmirror', 'foeSchool:1', 'mage', 'Send the {icebolt} back'], ['shadowmirror', 'foeSchool:2', 'warlock priest', 'Send the Fear or {shadow} back'],
    ['bloodwrath', 'foeStunned', '', 'Damage cooldowns belong inside a stun'], ['battletrance', 'foeFree,near:30,!hidden', '', 'Swing and cast faster'], ['moonlight', 'foeStunned', '', 'Extra critical strikes while they are helpless'], ['brightidea', 'foeStunned', '', 'Burst while they are helpless'], ['warbrooch', 'foeStunned', '', 'Burst while they are helpless'], ['eagleview', 'farther:14', '', 'Close the gap, or keep it'], ['wartremor', 'near:7,foeCasting', '', '{wartremor} interrupts anything'], ['wartremor', 'near:7,meLow:50', '', '{wartremor} buys time to heal or run'],
    ['tidewatercharm', 'foeCasting,foeLow:60', '', 'A ranged stun nobody expects'], ['skull', 'sheeped', '', 'The skull breaks {turnsheep}, {knockout} and {blind}'], ['netlauncher', 'farther:10,foeFree', 'melee', 'Net a melee attacker at range'], ['rockethelmx', 'farther:10,foeFree', '', 'Charge with a stun'], ['dustmagic', 'meLow:45,foeClean,foeFree', '', 'Put them to sleep to bandage or reset'], ['bandage', 'foeSoft,meLow:70', '', 'Bandage while they are in crowd control'],
    ['ironbomb', 'foeCasting,near:25', 'healer', 'Bomb the heal'], ['ironbomb', 'foeFree,foeLow:75,near:20,!hidden', '', 'Bomb them to land a finishing burst'], ['ironbomb', 'meLow:55,near:15,!hidden', '', 'Bomb them to break their momentum'],
  ],
  warrior:[
    ['triumphantblow', 'close,meLow:90', '', 'Strike after a kill to recover health'], ['berserkfury', 'feared', 'warlock priest warrior', '{berserkfury} ends Fear'], ['berserkfury', 'near:20,!feared,foeHigh:30', 'warlock priest', '{berserkfury} before the Fear lands gives immunity to it'], ['berserkfury', 'sheeped', 'rogue paladin', '{berserkfury} ends {knockout}, {eyejab} and {atonement}'], ['deathoath', 'near:12', 'warlock priest', '{deathoath} is also ten more seconds of Fear immunity'], ['abandon', 'foeStunned,foeLow:55', '', '{abandon} when they cannot answer'],
    ['pommelstrike', 'foeControl', '', 'Kick Fear or {turnsheep} first'], ['pommelstrike', 'foeHealing', '', 'Kick the heal'], ['shieldbutt', 'foeCasting', '', '{shieldbutt} when {pommelstrike} is down'], ['pommelstrike', 'foeHeavy', '', 'Kick the big cast'], ['pommelstrike', 'foeCasting', 'caster', 'Kick to lock the school'],
    ['charge', 'farther:8', '', 'Charge opens the fight'], ['cutoff', 'farther:8', '', '{cutoff} every time they jump away or kite'], ['hamstring', 'foeNotSlow,close', '', 'Never let them walk away from you'], ['cripplinghowl', 'foeNotSlow,near:9', 'mage hunter priest warlock', '{cripplinghowl} slows a kiter you cannot quite reach'],
    ['overwhelm', 'close', 'rogue druid hunter', '{overwhelm} punishes every dodge, above all {sidestep}'], ['disarm', 'foeBurst,close', 'warrior rogue paladin shaman hunter', '{disarm} their damage cooldown'], ['disarm', 'meLow:60,close', 'warrior rogue paladin', '{disarm} to survive'], ['ironbulwark', 'meLow:25,close', 'phys', '{ironbulwark} through the last burst'], ['raiseshield', 'meLow:45,close', 'rogue warrior', 'Block and answer with {payback}'], ['finalstand', 'meLow:25', '', '{finalstand}'], ['strikeback', 'close,foeHigh:40,foeFree', 'rogue warrior', '{strikeback} wins a toe-to-toe trade'],
    ['shout', 'meLow:35,near:9', '', '{shout} to get away or bandage'], ['skullrattle', 'close,foeFree', '', 'Stun for the burst'], ['gash', 'close,noBleed', 'rogue druid', '{gash} stops them slipping back into stealth'], ['shieldcrush', 'foeBuff,close', 'mage priest paladin', '{shieldcrush} strips a shield'], ['warcry', 'early', '', 'Shout before contact'], ['witheringshout', 'near:9,foeHigh:50,resHigh:55', 'phys', '{witheringshout} against weapons'], ['groundslam', 'near:7,foeHigh:50,resHigh:65', 'rogue druid shaman', '{groundslam} slows fast weapons'], ['wildswings', 'close,!resHigh:35', '', '{wildswings} for rage'], ['boilingblood', '!resHigh:25', '', 'Rage to open with'], ['deathoath', 'close,foeHigh:35', '', '{deathoath} for the trade'],
  ],
  rogue:[
    ['gutpunch', 'foeControl,cp:1,close', 'mage warlock druid', '{gutpunch} stops a {turnsheep} or Fear when Kick is down'], ['kick', 'foeControl,close', '', 'Kick {turnsheep} or Fear above everything else'], ['kick', 'foeHealing,close', '', 'Kick the heal'], ['eyejab', 'foeControl,close', '', '{eyejab} also stops a cast'], ['blind', 'foeHealing', 'priest paladin shaman druid', '{blind} stops a healer who gets out of reach'], ['kick', 'foeCasting,close', '', 'Kick to lock the school'],
    ['plannedkill', 'hidden', '', 'Free combo points before the opener'], ['knockout', 'hidden,!foeStunned', '', '{knockout} first to choose when the fight starts'], ['ambush', 'hidden,foeSoft', 'mage priest warlock hunter', 'Ambush cloth for the most damage'], ['stranglewire', 'hidden', 'mage', '{stranglewire} keeps a mage hiding in ice bleeding'], ['lowblow', 'hidden', '', '{lowblow} starts the stun chain'],
    ['iceveins', 'cp:4,close', '', '{iceveins} before the finisher'], ['gutpunch', 'cp:4,foeFree,close', '', '{gutpunch} once {lowblow} has run out, never on top of it'], ['gutpunch', 'cp:2,foeFree,close,foeBurst', '', '{gutpunch} to cover their damage cooldown'],
    ['disappearx', 'meLow:35,foeFree', '', '{disappearx} resets the fight and reopens with {lowblow}'], ['disappearx', 'foeControl', 'warlock', '{disappearx} drops a {gravecoil} or Fear in the air'], ['disappearx', 'rooted,farther:6', 'mage druid', '{disappearx} to get out of {ringfrost}'], ['sidestep', 'meLow:65,close,foeFree', 'warrior rogue paladin shaman druid hunter', '{sidestep} against weapons'], ['sprint', 'farther:9', '', 'Sprint after {shortjump}'], ['blind', 'meLow:40,foeFree', '', '{blind}, then bandage or restealth'], ['blind', 'foeBurst', 'warrior paladin shaman', '{blind} through their damage cooldown'], ['forethought', 'meLow:45', '', '{forethought} gives {disappearx}, {sidestep} and {blind} back'],
    ['sneak', '!close', '', 'Back into stealth whenever the fight pauses'], ['eyejab', 'meLow:50,foeClean,close', '', '{eyejab} to regain energy'], ['riposte', 'close', 'phys', '{riposte} disarms after a parry'], ['racingpulse', 'foeStunned,close', '', '{racingpulse} inside a stun'], ['stormblades', 'foeStunned,close', '', '{stormblades} inside a stun'], ['phantomstrike', 'close', 'phys', '{phantomstrike} for the dodge'], ['findgap', 'cp:4,foeBear', '', '{findgap} on a bear'], ['tea', '!resHigh:25,foeStunned', '', '{tea} to finish inside the stun'], ['deepbleed', 'cp:4,close', 'warrior paladin druid', '{deepbleed} ignores armor'],
  ],
  mage:[
    ['counter', 'foeHealing', '', '{counter} the heal'], ['counter', 'foeControl', '', '{counter} Fear or {turnsheep}'], ['counter', 'foeHeavy', 'caster', '{counter} the big cast'], ['shortjump', 'stunned', '', '{shortjump} ends {lowblow}, Charge or {hammer}'], ['encaseice', 'meLow:25', '', '{encaseice} out the burst and any bleeds'], ['encaseice', 'meDots:3,meLow:45', 'warlock priest', '{encaseice} clears every damage over time effect'], ['suddenwinter', 'meLow:50', '', '{suddenwinter} gives a second {encaseice}, {barrier} and {ringfrost}'],
    ['barrier', 'noShield', '', 'Keep {barrier} up'], ['ringfrost', 'near:9,foeFree', 'melee hunter', '{ringfrost} when they reach you, then step back'], ['shortjump', 'close,foeHeld', '', '{shortjump} away after {ringfrost}'], ['shortjump', 'close,foeStunned', 'melee', '{shortjump} out of melee while they cannot follow'], ['cone', 'near:9,foeNotSlow', 'melee', '{cone} to slow what gets close'], ['wavefire', 'near:9,foeNotSlow', 'melee', '{wavefire} to slow what gets close'],
    ['readymind', 'foeSoft', '', '{readymind} for an instant {greatfireball}'], ['turnsheep', 'foeClean,foeFree,burstUp', '', '{readymind} {turnsheep}'], ['turnsheep', 'foeClean,foeFree,meLow:60', '', '{turnsheep} to reset the range and the cooldowns'], ['turnsheep', 'foeClean,foeFree,farther:10', 'warrior rogue paladin hunter priest', '{turnsheep} early to set up a full cast'], ['drawmana', 'foeSoft,manaLow:40', '', 'Drink deep while they are a sheep'], ['greatfireball', 'foeSoft', '', 'A full {greatfireball} on a sheep'], ['arcanesurge', 'foeSoft', '', 'Open from {turnsheep} with a long cast'], ['icebolt', 'foeSoft', '', 'Open from {turnsheep} with a long cast'],
    ['iciclespear', 'foeHeld', '', '{iciclespear} shatters a frozen target'], ['arcanemight', 'foeStunned', '', '{arcanemight} when they cannot answer'], ['ignition', 'foeStunned', '', '{ignition} when they cannot answer'], ['liftcurse', 'meCurse', 'warlock', 'Remove {cursebabbling} or {cursetorment}'], ['wardfrost', 'foeFree,near:36', 'mage shaman', '{wardfrost} against frost'], ['wardfire', 'foeFree,near:36', 'warlock mage', '{wardfire} against fire'], ['manaward', 'meLow:40,close', 'phys', '{manaward} as a last layer'], ['fireburst', 'foeLow:20', '', 'Finish with an instant'],
  ],
  warlock:[
    ['sealmagic', 'foeHealing', '', '{sealmagic} the heal'], ['sealmagic', 'foeControl', '', '{sealmagic} the {turnsheep} or Fear'], ['sealmagic', 'foeHeavy', 'caster', '{sealmagic} the big cast'], ['eatmagic', 'meMagic', 'mage priest warlock shaman druid', '{eatmagic} eats {turnsheep}, {ringfrost} or {pain} off you'], ['eatenemymagic', 'foeShield', 'mage priest', '{eatmagic} eats the shield'],
    ['gravecoil', 'close,meLow:80', '', '{gravecoil} is instant and heals, so it answers a melee opener'], ['gravecoil', 'meLow:45', '', '{gravecoil} to recover'], ['dreadfulhowl', 'near:9,foeFree', 'melee', '{dreadfulhowl} when they are on you'], ['fear', 'foeFree,!close', '', 'Fear, then damage over time, then Fear again'], ['fear', 'foeFree,!foeKick', '', 'Fear once their interrupt is spent'], ['beguile', 'foeFree,foeClean', '', '{beguile} when Fear has diminished'], ['offeringx', 'meLow:55', '', '{offeringx} the demon for its shield'], ['sharedsoul', 'early', '', '{sharedsoul} shares damage with the demon'],
    ['cursebabbling', 'foeFree,foeNotSlow', 'mage priest shaman', '{cursebabbling} makes every cast easy to interrupt'], ['curseweariness', 'foeNotSlow,farther:5', 'warrior rogue paladin shaman druid', '{curseweariness} to kite'], ['cursefrailty', 'close,foeHigh:80', 'warrior rogue', '{cursefrailty} softens a melee opener'], ['wardshadow', 'near:36', 'warlock priest', '{wardshadow} in a shadow duel'], ['drain', 'foeStunned,meLow:85', '', '{drain} while they run in fear'], ['spiritflame', 'foeSoft', '', '{spiritflame} while they are seduced'], ['stealmana', 'foeMana:30', 'healer mage', 'Drain the last of their mana'], ['bloodmana', 'manaLow:25,meHigh:50', '', '{bloodmana} when healthy'], ['burn', 'foeLow:20', '', '{burn} to finish'],
  ],
  priest:[
    ['silence', 'foeHealing', '', 'Silence the heal'], ['silence', 'foeControl', '', 'Silence Fear or {turnsheep}'], ['silence', 'foeHeavy', 'caster', 'Silence the big cast'], ['wardfear', 'early', 'warlock priest warrior', '{wardfear} eats the first Fear'], ['wordwarding', 'noShield,meLow:95', '', 'Shield before the damage, not after'], ['scream', 'near:8,foeFree', '', '{scream} when they reach you'], ['unravelmagic', 'meMagic,rooted', 'mage druid', 'Dispel {ringfrost} or {roots}'], ['unravelmagic', 'meMagic,meDots:3', 'warlock priest druid', 'Dispel damage over time'], ['unravelenemy', 'foeShield', 'mage priest', 'Dispel {barrier} or {wordwarding}'], ['unravelenemy', 'foeBuff', 'paladin druid shaman', 'Dispel {freedom} or heals over time'],
    ['mindcontrol', 'foeFree,foeClean,meLow:55', '', '{mindcontrol} sends them away while you recover'], ['lastprayer', 'meLow:35', '', '{lastprayer} is instant'], ['clearmind', 'meLow:50', '', 'Free, critical heal'], ['greatheal', 'foeStunned,meLow:55', '', 'Big heal while they run'], ['flash', 'foeStunned,meLow:70', '', 'Heal while they cannot stop you'], ['contritionheal', 'meLow:60', '', '{contrition} heals while moving'], ['restorex', 'meLow:75', '', '{restorex} ticks through stuns'], ['travelingprayer', 'meLow:90', '', '{travelingprayer} answers each hit'], ['flash', 'meLow:45', '', 'Heal or die'], ['shadeform', '!inForm,meHigh:55', '', 'Back into {shadeform} once safe'], ['purgedisease', 'meDots:3', 'priest', 'Cure {raveningplague}'],
    ['searmana', 'foeStunned', 'healer mage warlock', '{searmana} while they cannot answer'], ['searmana', 'foeFree,meHigh:80,farther:8', 'paladin priest', 'Win a healer duel on mana'], ['leechingembrace', 'early', '', '{leechingembrace} turns damage into healing'], ['surgepower', 'foeStunned', '', '{surgepower} for the burst'], ['sacredburst', 'near:9,meLow:80', 'rogue druid', '{sacredburst} hits and heals without a cast'], ['death', 'foeLow:18', '', '{death} to finish'], ['mindlash', 'foeNotSlow,farther:5', 'melee', '{mindlash} slows them on the way in'],
  ],
  paladin:[
    ['hammer', 'foeHealing,near:10', '', '{hammer} is a paladin\'s interrupt'], ['hammer', 'foeControl,near:10', '', 'Hammer the Fear or {turnsheep}'], ['atonement', 'foeControl', '', '{atonement} reaches a caster at range'], ['bubble', 'meLow:18', '', '{bubble}, then heal to full'], ['sacredlight', 'foeStunned,meLow:60', '', 'Heal inside your own stun'], ['sacredlight', 'meLow:70,!foeCasting,noShield,!near:12', '', 'Heal at range'], ['knightbulwark', 'meLow:40', '', '{knightbulwark} absorbs a whole health bar'], ['wardingblessing', 'meLow:35,close', 'warrior rogue hunter', '{wardingblessing} stops every weapon'], ['healinghands', 'meLow:12', '', '{healinghands} as the very last answer'],
    ['freedom', 'held', '', '{freedom} out of roots and slows'], ['freedom', 'farther:8,foeFree', 'mage hunter', '{freedom} before they kite'], ['purify', 'meMagic,held', 'mage druid priest shaman', '{purify} the root or slow'], ['purify', 'mePoison', 'rogue hunter', '{purify} crippling poison and stings'], ['purify', 'meDots:2', 'warlock priest druid', '{purify} damage over time'], ['repelevil', 'foeFree', 'warlock', '{repelevil} takes the demon out of the fight'], ['banishevil', 'near:30', 'warlock priest', '{banishevil} burns undead and demons'],
    ['hammer', 'foeFree,near:9,foeLow:70', '', 'Stun for the burst'], ['atonement', 'foeFree,foeClean,meLow:50', '', '{atonement} to heal up'], ['blessedfavor', 'meLow:55', '', '{blessedfavor} makes the next heal critical'], ['sacredjolt', 'meLow:65,near:18', '', '{sacredjolt} heals and hurts, instantly'], ['vigillight', 'meLow:75', '', '{vigillight}'], ['gleamlight', 'meLow:45', '', '{gleamlight} when there is no time'], ['hammerreckoning', 'foeLow:20', '', '{hammerreckoning} catches a runner'], ['sacredshield', 'close', 'phys', '{sacredshield} against weapons'], ['sigiljustice', 'farther:12', 'mage hunter', '{sigiljustice} for stuns on contact'], ['sigilauthority', 'early', '', '{sigilauthority}'], ['sigilvirtue', 'early', '', '{sigilvirtue}'],
  ],
  hunter:[
    ['disorientingshot', 'foeControl,near:15', '', '{disorientingshot} stops the cast'], ['menace', 'foeControl', '', '{menace} stops the cast'], ['disorientingshot', 'foeHealing,near:15', '', '{disorientingshot} stops the heal'], ['playdead', 'foeHeavy', 'mage warlock priest shaman', '{playdead} drops the cast in the air'], ['trap', 'near:7,foeClean', 'melee', '{trap} at your feet when they reach you'], ['chillingtrap', 'near:7', 'warrior paladin', '{chillingtrap} slows everything around it'], ['disorientingshot', 'close,foeFree', '', '{disorientingshot}, then step out of the dead zone'], ['leapback', 'close', '', '{leapback} out of the dead zone'], ['firetrapx', 'near:6', 'rogue druid', '{firetrapx} burns anyone trying to restealth'], ['wing', 'foeNotSlow,close', '', '{wing}, then walk away'], ['answeringblow', 'close', 'phys', '{answeringblow} roots after a parry'], ['menace', 'close,foeFree', '', 'Pet stun to get clear'], ['parryingstance', 'meLow:50,close', 'phys', '{parryingstance} against weapons'],
    ['flare', 'foeGone', 'rogue druid', '{flare} pulls them out of stealth'], ['mark', 'early', 'rogue druid', '{mark} stops them vanishing for good'], ['snakebitearrow', 'farther:8', 'rogue', '{snakebitearrow} stops them restealthing'], ['drainingarrow', 'farther:8', 'mage priest paladin shaman warlock', '{drainingarrow} drains the caster dry'], ['dazingshot', 'foeNotSlow,farther:8', 'melee', '{dazingshot} keeps them out there'], ['frightenbeast', 'farther:8', 'druid hunter', '{frightenbeast} scares a shifted druid or a hunter’s pet'], ['cheetahstride', 'foeHeld,!close,near:12', '', '{cheetahstride} to make distance'], ['steadyshot', 'foeSoft,farther:8', '', '{steadyshot} from a trap'], ['bandage', 'foeSoft,meLow:75', '', 'Bandage behind a trap'],
    ['beastfury', 'foeFree,near:30', '', '{beastfury} makes the pet unstoppable'], ['quickdraw', 'foeStunned,farther:8', '', '{quickdraw} while they cannot close'], ['weaselbite', 'close', 'phys', '{weaselbite} after a dodge'], ['talonstrike', 'close', '', '{talonstrike} in melee'], ['runningkick', 'close', '', '{runningkick}'],
  ],
  shaman:[
    ['earth', 'foeControl', '', '{earth} the {turnsheep} or Fear'], ['earth', 'foeHealing', '', '{earth} the heal'], ['ground', 'foeControl', 'mage warlock priest druid', '{ground} eats the {turnsheep} or Fear'], ['ground', 'foeHeavy', 'mage warlock hunter', '{ground} eats the big spell'], ['earth', 'foeCasting', 'caster', '{earth} to lock the school'], ['quakingtotem', 'near:28,foeFree', 'warlock priest warrior', '{quakingtotem} down before the Fear'], ['stripmagic', 'foeShield', 'mage priest', '{stripmagic} {barrier} or {wordwarding}'], ['stripmagic', 'foeBuff', 'paladin priest druid shaman mage', '{stripmagic} {freedom}, {surgepower} or heals over time'],
    ['manatide', 'manaLow:45', '', '{manatide} restores mana while you heal'], ['graspingearth', 'near:9,foeFree', 'melee', 'Root them and step away'], ['clingingearthtotem', 'foeNotSlow,near:9', '', '{clingingearthtotem} holds a kiter or an attacker'], ['frost', 'foeNotSlow,near:20', '', '{frost} so they cannot leave, or cannot reach you'], ['wolf', 'farther:16', 'hunter mage', '{wolf} to close, and it cannot be turned into a sheep'], ['drawoutpoison', 'mePoison', 'rogue hunter', 'Cure crippling poison and stings'], ['naturehaste', 'meLow:40', '', '{naturehaste} makes the next heal instant'], ['mendingtide', 'burstNext,meLow:60', '', 'Instant {mendingtide}'], ['healingcurrent', 'meLow:85', '', '{healingcurrent} heals through stuns'], ['wave', 'foeStunned,meLow:65', '', 'Heal while they cannot stop it'], ['wave', 'meLow:40,!foeKick', '', 'Heal once their interrupt is spent'], ['wave', 'meLow:30', '', 'Heal or die'],
    ['furyseer', 'close,foeFree', '', '{furyseer} on contact'], ['commandlightning', 'foeFree,near:30', '', '{commandlightning} for quick casts'], ['stormshield', 'early', '', '{stormshield} punishes fast weapons'], ['whirlpoolbolt', 'whirlpoolReady', '', 'Spend five charges on {whirlpoolbolt}'], ['whirlpoolbolt', 'farther:6', '', '{whirlpoolbolt} is instant at range'], ['burningtotem', 'near:18,foeFree', '', '{burningtotem} for steady damage'],
  ],
  druid:[
    ['bearform', 'sheeped', 'mage', 'Shift out of {turnsheep}'], ['bark', 'stunned,meLow:70', '', '{bark} works while stunned'], ['bearform', 'rooted,inBear', '', 'Shift again to drop a root'], ['catform', 'rooted,inForm,!inBear', '', 'Shift again to drop a root'], ['bearform', 'held,!inForm,close', 'phys', 'Shift to break the slow and take the hits as a bear'], ['leap', 'foeCasting,farther:8', '', '{leap} interrupts and roots'], ['dbash', 'foeHealing', '', 'Bash the heal'], ['dbash', 'close,meLow:45,foeFree', '', 'Bash, then heal'],
    ['feralbite', 'inBear,close', '', 'Bear hits hard for its rage'], ['raggedwound', 'inBear,close', '', '{raggedwound} bleeds through armor'], ['maul', 'inBear,close', '', '{maul} with spare rage'], ['enrage', 'inBear,!resHigh:20', '', 'Enrage for rage'],
    ['ravage', 'hidden,foeSoft', '', '{ravage} from behind'], ['ravage', 'hidden', 'mage priest warlock hunter', '{ravage} opens hardest on light armor'], ['pounce', 'hidden', '', 'Pounce starts the fight with a stun'], ['naturehaste', 'meLow:40', '', '{naturehaste} makes the next heal instant'], ['mendingtouch', 'burstNext,meLow:60', '', 'Instant {mendingtouch}'], ['rapidmending', 'meLow:60', '', '{rapidmending} is instant'], ['newgrowth', 'foeHeld,meLow:65,!close', '', 'Heal behind {roots}'], ['newgrowth', 'foeStunned,meLow:65', '', 'Heal while they cannot stop it'], ['slowbloom', 'meLow:70,foeStunned', '', '{slowbloom} while they are held'], ['furioushealing', 'meLow:45', '', '{furioushealing} as a bear'], ['bearform', 'meLow:35,close,!foeStunned,!inBear', 'phys', 'Bear form when a weapon class has you low'], ['bark', 'meLow:55', '', '{bark} for the burst'],
    ['roots', 'foeFree,close,foeKick', 'none', ''], ['roots', 'foeNotSlow,farther:7,foeFree', 'warrior paladin rogue', '{roots} on anything that must reach you'], ['wintersleep', 'foeFree', 'druid hunter', '{wintersleep} stops a shifted druid or a hunter’s pet'], ['thornygrasp', 'near:12', 'melee', '{thornygrasp} roots the first to hit you'], ['fairylight', 'near:28,!hidden', 'rogue druid', '{fairylight} keeps them out of stealth'], ['travel', 'farther:20', 'hunter mage', '{travel} to close, and it cannot be turned into a sheep'], ['liftcursewild', 'meCurse,meDots:3', 'warlock', 'Remove the curse'], ['purgepoison', 'mePoison,meLow:75', 'rogue hunter', '{purgepoison}'], ['dash', 'farther:12', 'mage hunter', 'Dash after a kiter'], ['spreadingbloom', 'foeStunned,meLow:80', '', '{spreadingbloom} while they are held'], ['tigerhunger', 'close,resHigh:80,inForm,!inBear', '', '{tigerhunger}'], ['prowl', 'farther:9,inForm', '', 'Back into stealth whenever the fight pauses'], ['quickenspirit', 'manaLow:20', '', '{quickenspirit}'], ['owlform', '!inForm,meHigh:60', '', 'Back into {owlform}'],
  ],
};
IF.burstNext = {t:'my next spell is instant', f:(F, f) => !!(f.next && f.next.instant)};
const row = ([d, w, vs, t], i) => ({do:d, all:w.split(',').map(c => { const [k, n] = c.split(':'); return [k, +n || 0]; }), vs:vs ? vs.split(' ') : null, why:t, i, notice:/foeC|foeHeal|foeHeavy|foeSchool/.test(w)});
let q0 = 0; for (const c in TREE) TREE[c] = TREE[c].map(x => row(x, q0++)).filter(x => !(x.vs && x.vs[0] === 'none'));
const rules = f => f.rules || (f.rules = [...f.react.map((r, i) => ({do:r.do, all:[[r.if || 'always', r.n || 0], ...(r.and ? [[r.and, r.m || 0]] : [])], vs:r.vs || null, i:'r' + i, notice:/^foe(C|Hea)/.test(r.if || '')})), ...TREE[f.cls].filter(r => !f.C.shapes || f.T.feral && !f.T.bear || !['dash', 'tigerhunger', 'prowl', 'travel'].includes(r.do) && !(f.T.bear && r.do === 'catform')), ...TREE.any].filter(r => f.kit.includes(r.do) || r.do === 'run'));
const fits = (F, f, e, r) => against(r.vs, e) && r.all.every(([k, n]) => ask(F, f, e, k, n));

// ---------------------------------------------------------------- playing it. The away fighter and the test players share this: only their eyes, wits and hands differ.
const SKILL = { // see: seconds to react. eye: chance to notice a cast. wit: chance to make the right choice. press: seconds late on Attack. fake: how often a cast is a bait
  novice:{see:[.9, 1.5], eye:.12, wit:.15, press:[.5, 1.3], fake:0}, easy:{see:[.7, 1.2], eye:.3, wit:.35, press:[.3, .8], fake:0}, casual:{see:[.45, .8], eye:.35, wit:.45, press:[.08, .35], fake:0}, away:{see:[.4, .8], eye:.4, wit:.5, press:[.08, .35], fake:0},
  average:{see:[.33, .55], eye:.65, wit:.75, press:[.05, .22], fake:0}, good:{see:[.26, .4], eye:.85, wit:.9, press:[.03, .14], fake:.25}, expert:{see:[.2, .3], eye:.96, wit:.98, press:[.02, .08], fake:.5},
}, AWAY = SKILL.away;
const STOPS = ['pommelstrike', 'shieldbutt', 'kick', 'counter', 'sealmagic', 'silence', 'earth', 'eyejab', 'gutpunch', 'hammer', 'skullrattle', 'dbash', 'leap', 'menace', 'disorientingshot', 'gravecoil', 'wartremor', 'blind', 'scream', 'dreadfulhowl', 'shout', 'ironbomb', 'tidewatercharm'];
const CONTROL = ['mindcontrol', 'knockout', 'turnsheep', 'wintersleep', 'beguile', 'atonement', 'frightenbeast', 'repelevil', 'fear', 'disorientingshot', 'blind', 'roots', 'menace', 'skullrattle', 'hammer', 'dbash'], BURST = ['ringfrost', 'dreadfulhowl', 'scream', 'shout', 'wartremor', 'chillingtrap', 'trap', 'graspingearth', 'clingingearthtotem', 'cripplinghowl'];
const AREA = ['cleave', 'spinningblades', 'groundslam', 'witheringshout', 'hallowedground', 'volley', 'multi', 'stormblades', 'sacredburst', 'explodingtotem', 'chain', 'wavefire', 'cone', 'pillarfire', 'icestorm', 'arcaneburst', 'firefromabove', 'swipe', 'howlingstorm', 'demolitioncharge', 'ironbomb'];
// Who to hit: whoever runs for help, then an enemy player, then a healer, then the weakest. What to do about the rest: control one, scatter or freeze them when hurt, or hit them all.
const packPlay = (F, f, b, L, rng, t) => {
  for (const c of F.coming) if (!b.cues || !b.cues[c.id]) { (b.cues ||= {})[c.id] = 1; if (rng() < L.eye * .7) (b.turn = {id:c.id, at:t + L.see[0] + rng() * (L.see[1] - L.see[0])}); } if (b.turn && t >= b.turn.at) { face(F, 'a', b.turn.id, !!F.ally); b.turn = null; }
  if (t >= (b.lookAt || 0)) { b.lookAt = t + .5 + L.see[0]; const V = up(F).filter(m => !m.stealth), smart = rng() < L.wit, rank = m => soft(m) ? 9 : m.running ? dist(f, m) < 25 ? 0 : 5 : !m.mob ? 1 : m.mob === 'healer' ? 2 : 3; if (V.length > 1 && smart) { const m = V.sort((p, q) => rank(p) - rank(q) || p.hp - q.hp || p.i - q.i)[0]; if (m && m !== F.b && (rank(m) < rank(F.b) || soft(F.b) || m.hp < F.b.hp * .6)) aim(F, m); } b.clever = rng() < L.wit; }
  const V = up(F).filter(m => !m.stealth); { const c = up(F).find(m => m.cast && m.cast.k === 'mcrush' && t - m.cast.from > L.see[0] && dist(f, m) < 25); if (c && b.crush !== c.cast.from) { b.crush = c.cast.from; b.dodge = rng() < L.eye ? c.side : null; } if (c && b.dodge === c.side && !f.wind) for (const k of STOPS) if (f.kit.includes(k) && can(F, f, k, true, c) && !(f.cast && !A[k].off)) return {k, on:c.side}; }
  if (V.length < 2 || !b.clever || f.cast || f.wind || f.gcd > t + QUEUE) return null; const near = foesNear(F, f, 10).length, free = V.filter(m => m !== F.b && !hard(m) && !m.running);
  if (free.length && (V.length > 2 || f.hp / f.max < .75 || f.kit.includes('mindcontrol'))) for (const k of CONTROL) if (f.kit.includes(k) && !(f.cd[k] > t)) for (const m of free) if (can(F, f, k, true, m) && worth(F, f, k, m)) return {k, on:m.side};
  if (near > 1 && (f.ranged || f.hp / f.max < .55)) for (const k of BURST) if (f.kit.includes(k) && can(F, f, k, true) && worth(F, f, k)) return {k};
  if (V.length > 1) for (const k of AREA) { const a = A[k]; if (!f.kit.includes(k) || a.form && f.C.shapes && a.form !== f.form || !can(F, f, k, true) || !worth(F, f, k)) continue; const n = foesNear(F, a.near ? f : F.b, a.near || a.aoe || a.thrown || 8).length; if (n >= (a.chan || a.cast ? 3 : 2)) return {k}; }
  return null;
};
const think = (F, side, b, L, rng) => {
  const f = at(F, side), e = other(F, f), t = F.t, d = dist(f, e), h = hard(f); if (!b.on) { b.on = 1; b.r = {}; b.p = 0; } let wait = false, go = null;
  if (F.foes && f === F.a && !h) { const q = packPlay(F, f, b, L, rng, t); if (q) { if (!f.want || f.want.k === 'attack') f.want = {...q, end:t + .3}; wait = true; } if (F.b !== e) return think(F, side, b, L, rng); }
  for (const r of rules(f)) {
    if (r.do === 'run') { if (F.foes && !f.flee && fits(F, f, e, r)) flee(F, side); continue; }
    const hit = !((f.cd[r.do] || 0) > t + QUEUE) && fits(F, f, e, r) && can(F, f, r.do, true) && worth(F, f, r.do); if (!hit) { if (b.r[r.i] && t > b.r[r.i].till) delete b.r[r.i]; continue; }
    let m = b.r[r.i]; if (!m) m = b.r[r.i] = {at:t + L.see[0] + rng() * (L.see[1] - L.see[0]), ok:rng() < (r.notice ? L.eye : L.wit)}; m.till = t + (r.notice ? .1 : 2.5); if (!m.ok) { if (t > m.at + 4) delete b.r[r.i]; continue; }
    if (t >= m.at) { go = r; break; } if (!A[r.do].off) wait = true;
  }
  if (go) { if (!f.want || f.want.k === 'attack') f.want = {k:go.do, end:t + .3}; wait = true; }
  // walking
  let mx = 0, mz = 0, room = false; const held = has(e, 'root') || slowed(e) >= .3, off = hard(e), hunts = !!f.C.shot, melee = !f.ranged, nx = f.want ? f.want.k === 'attack' ? ordersPeek(F,f) : f.want.k : null, longCast = k => k && own(A, k) && A[k].cast && !A[k].moving && !(f.next && f.next.instant);
  if (f.flee) mz = -1; else if (e.stealth || h) mz = 0; else if (melee) { mz = d > 2.4 ? 1 : 0; if (f.C.sneak && f.form !== 'bear' && (off || f.stealth) && !behind(f, e) && L.wit > .3) { mx = 1; mz = d > 3 ? .6 : 0; } if (f.stealth && d > 2.4) mz = 1; }
  else { const far = hunts ? 34 : 28, tight = hunts ? 9 : 7; if (d > far) mz = 1; else if (!e.ranged && L.wit > .2 && !f.cast) { if (flag(e, 'immAll') || (held || off) && d < (hunts ? 12 : 11)) { mz = -1; room = d < tight; } else if (hunts && d < 8.5) mz = -1; } else if (hunts && d < 8.5 && !f.cast) mz = -1; }
  if (F.foes && f === F.a && b.dodge) { const c = up(F).find(m => m.side === b.dodge); if (c && c.cast && c.cast.k === 'mcrush') { if (c.cast.end - t < 1.7 && !h) { mz = -1; mx = 0; if (f.cast && !A[f.cast.k].moving) stopCast(F, f, 'cancel'); f.mx = 0; f.mz = -1; return; } } else b.dodge = null; }
  if (!f.cast && longCast(nx)) { if (room && !off) f.want = null; else mx = mz = 0; } if (!f.T.bear && f.form === 'bear' && f.hp / f.max < .5 && d < 7) wait = true;
  if (f.cast && !A[f.cast.k].moving) { mx = mz = 0; if (L.fake && !b.bluff && A[f.cast.k].spell && !f.cast.chan && t - f.cast.from > .45 && d < 9 && IF.foeKick.f(F, f, e) && !hard(e) && rng() < L.fake) { b.bluff = t + 7; mx = 1; } } if (b.bluff < t) b.bluff = 0;
  const l = hypot(mx, mz) || 1; f.mx = mx / l; f.mz = mz / l;
  if (!wait && !f.want && f.gcd <= t && !f.cast && !f.wind && !h && ordersPeek(F,f) && !(room && !off && longCast(ordersPeek(F,f)))) { if (!b.p) b.p = t + L.press[0] + rng() * (L.press[1] - L.press[0]); if (t >= b.p) { f.want = {k:'attack', end:t + .3}; b.p = 0; } }
};

// ---------------------------------------------------------------- loadouts
const S1 = x => x.endsWith('!') ? {do:x.slice(0,-1), if:'piloted'} : x.endsWith('*') ? {do:x.slice(0, -1), wait:true} : x.includes('@') ? {do:x.split('@')[0], if:'cp', n:+x.split('@')[1]} : x; // ! manual, * pool on orders, @n with n combo points
const D = (o, l, s) => ({o:o.split(' ').filter(Boolean).map(S1), l:l.split(' ').map(S1), s:s.split(' ')});
const KITS = { // opener | what Attack cycles through | eight buttons, most used first
  warrior:[D('charge cutoff! warcry', 'cutoff! finishoff grievousstrike* overwhelm impalingthrust gash heavyblow valiantblow', 'pommelstrike cutoff hamstring berserkfury charge overwhelm disarm shout'), D('charge cutoff! warcry', 'cutoff! finishoff bloodluststrike* overwhelm spinningblades gash valiantblow', 'pommelstrike cutoff cripplinghowl berserkfury deathoath charge hamstring shout'), D('charge cutoff! warcry', 'cutoff! payback shieldcrush* finishoff gash breakarmor valiantblow', 'shieldbutt cutoff skullrattle berserkfury raiseshield hamstring disarm ironbulwark')],
  paladin:[D('sigilvirtue', 'judge sacredjolt sacredstrike hammerreckoning hallowedground sigilvirtue', 'hammer gleamlight sacredlight freedom purify bubble knightbulwark sacredjolt'), D('sigilvirtue', 'sacredshield swiftverdict judge sacredstrike hallowedground hammerreckoning sigilvirtue', 'hammer gleamlight sacredlight freedom purify bubble knightbulwark wardingblessing'), D('sigilauthority', 'hammerreckoning swiftverdict judge sacredstrike hallowedground sigilauthority', 'hammer atonement freedom purify gleamlight sacredlight bubble wardingblessing')],
  hunter:[D('mark snakebitearrow', 'hawk steadyshot arcane multi talonstrike wing', 'dazingshot menace trap wing leapback playdead flare beastfury'), D('mark snakebitearrow', 'steadyshot longshot arcane multi talonstrike wing', 'disorientingshot dazingshot trap wing leapback playdead flare quickdraw'), D('mark snakebitearrow', 'arcane steadyshot multi runningkick talonstrike weaselbite wing', 'disorientingshot dazingshot trap wing answeringblow parryingstance playdead flare')],
  rogue:[D('sneak lowblow', 'disembowel@4 slice@2 shiv maim* backthrust wickedstrike', 'kick gutpunch eyejab blind disappearx sidestep sprint iceveins'), D('sneak lowblow', 'disembowel@4 slice@2 shiv wickedstrike', 'kick gutpunch eyejab blind disappearx sidestep sprint racingpulse'), D('sneak plannedkill lowblow', 'markedgrave disembowel@4 shiv backthrust openvein', 'kick gutpunch eyejab blind disappearx sidestep sprint forethought')],
  priest:[D('wordwarding', 'pain contrition mindspike sacredflame smite', 'silence scream wordwarding flash contritionheal unravelenemy unravelmagic mindcontrol'), D('wordwarding', 'pain mindspike sacredflame death smite', 'scream wordwarding flash restorex travelingprayer mindcontrol unravelmagic lastprayer'), D('wordwarding leechingembrace', 'pain raveningplague mindspike death mindlash', 'silence scream wordwarding flash unravelenemy unravelmagic mindcontrol shadeform')],
  shaman:[D('stormshield', 'flame chain bolt burningtotem', 'earth ground frost clingingearthtotem stripmagic wave naturehaste quakingtotem'), D('stormshield', 'storm flame whirlpoolbolt lava frost', 'earth ground frost stripmagic wave naturehaste quakingtotem wolf'), D('stormshield', 'flame chain bolt burningtotem', 'earth ground frost healingcurrent wave naturehaste manatide graspingearth')],
  mage:[D('', 'arcanesurge arcanefury fireburst arcanesurge arcanedarts', 'counter ringfrost shortjump turnsheep readymind cone arcanemight manaward'), D('', 'greatfireball fireburst singe fireball', 'counter ringfrost shortjump turnsheep wavefire cone ignition manaward'), D('barrier', 'iciclespear fireburst icebolt', 'counter ringfrost shortjump turnsheep barrier encaseice suddenwinter cone')],
  warlock:[D('creepingrot', 'creepingrot cursetorment saplife torture setablaze shadow', 'fear gravecoil dreadfulhowl sealmagic eatmagic curseweariness drain stone'), D('sharedsoul creepingrot', 'creepingrot cursetorment saplife setablaze shadow', 'fear gravecoil dreadfulhowl sealmagic eatmagic eatenemymagic drain stone'), D('setablaze', 'setablaze burstflame burn creepingrot burnash', 'fear gravecoil dreadfulhowl beguile spiritflame cursebabbling drain stone')],
  druid:[D('moonbeam', 'moonbeam swarm fallingstar natureanger', 'roots leap newgrowth bark naturehaste thornygrasp slowbloom bearform'), D('pounce', 'ripopen@5 bite@3 rakingclaws tearapart* claw', 'leap dbash catform bearform bark newgrowth naturehaste fairylight'), D('moonbeam', 'moonbeam fallingstar natureanger', 'roots leap newgrowth slowbloom rapidmending bark naturehaste bearform')],
};
const BEAR = D('enrage leap', 'feralbite raggedwound maul', 'leap dbash enrage swipe bark furioushealing naturehaste mendingtouch');
const PET = ['spellhound', 'spellhound', 'succubus'], LIMIT = {poisons:['quick', 'deadly', 'wound', 'hobbling'], opener:3, loop:[3, 8], react:20, slots:12, pack:FULL, bag:{potions:1, bombs:1, total:4}, pets:['spellhound', 'succubus', 'voidguard', 'imp'], beasts:['wolf', 'cat', 'bear']};
const defaults = (cls, spec, race, feral) => { const h = HOME[cls]; if (spec === undefined) spec = h[1]; if (!race) race = h[0]; const wild = cls === 'druid' && spec === 1, k = wild && feral === 'bear' ? BEAR : KITS[cls][spec], o = {v:2, cls, spec, race, opener:k.o.map(x => typeof x === 'string' ? x : {...x}), loop:k.l.map(x => typeof x === 'string' ? x : {...x}), react:[], slots:[...k.s, 'ironbomb', 'warmedallion', RACE[race].act[0], 'heal'], bag:{heal:1, ironbomb:1}, trinket:null}; if (CLASS[cls].demon) o.pet = PET[spec]; if (cls === 'hunter') o.pet = 'wolf'; if (wild) o.feral = k === BEAR ? 'bear' : 'cat'; return o; };
const upgrade = r => { // v1 rotations keep what still exists
  if (r.v === 2) return r; const o = defaults(r.cls), all = options(o.cls, o.spec, o.race), keep = l => (l || []).filter(s => all.includes(norm(s).do) && !A[norm(s).do].item); const l = keep(r.loop); if (l.length >= 3) o.loop = l; o.opener = keep(r.opener).slice(0, 3);
  o.react = (r.react || []).filter(x => all.includes(x.do) && own(IF, x.if) && (!x.and || own(IF, x.and))).slice(0, 20); o.bag = Object.fromEntries(Object.entries(r.bag || {}).filter(([k, v]) => v && own(A, k) && A[k].item)); o.slots = o.slots.map(k => k && A[k].item && !o.bag[k] ? null : k); return o;
};
// Is this loadout legal? Returns null if it is, or the reason it isn't. Use it on anything a player sends.
const check = R => {
  if (!R || typeof R !== 'object' || !own(CLASS, R.cls)) return 'unknown class or version'; const arr = (x, lo, hi) => Array.isArray(x) && x.length >= lo && x.length <= hi, num = n => n === undefined || typeof n === 'number' && n >= 0 && n <= 100, id = k => k === undefined || typeof k === 'string' && own(IF, k[0] === '!' ? k.slice(1) : k);
  const C = CLASS[R.cls]; if (R.v !== 1 && R.v !== 2) return 'unknown class or version'; let all = C.kit;
  if (R.v === 2) { if (![0, 1, 2].includes(R.spec)) return 'unknown spec'; if (!own(RACE, R.race) || !RACE[R.race].c.split(' ').includes(R.cls)) return 'that race cannot be that class'; all = options(R.cls, R.spec, R.race); if (R.trinket !== null && R.trinket !== undefined && (!TRINKETS.includes(R.trinket) || R.trinket === 'warmedallion')) return 'bad trinket'; if (R.pet !== undefined && !(C.demon ? LIMIT.pets : R.cls === 'hunter' ? LIMIT.beasts : []).includes(R.pet)) return 'bad pet';
    if (R.feral !== undefined && !(R.cls === 'druid' && R.spec === 1 && ['cat', 'bear'].includes(R.feral))) return 'bad form'; } else all = [...all, ...ITEMS, 'warmedallion'];
  if (R.poison !== undefined && (R.cls !== 'rogue' || !LIMIT.poisons.includes(R.poison))) return 'bad poison';
  const good = (s, own2) => s && typeof s === 'object' && typeof s.do === 'string' && own2.includes(s.do) && id(s.if) && id(s.and) && num(s.n) && num(s.m) && (s.vs === undefined || arr(s.vs, 1, 9) && s.vs.every(v => own(CLASS, v) || own(GROUP, v)));
  if (!arr(R.opener || [], 0, LIMIT.opener) || !arr(R.loop, ...LIMIT.loop) || !arr(R.react || [], 0, LIMIT.react)) return 'too many or too few steps'; const mine = R.v === 2 ? abilities(R.cls, R.spec) : C.kit;
  for (const x of (R.opener || []).concat(R.loop)) { const s = norm(x); if (!good(s, mine)) return `bad step ${s && s.do}`; } for (const x of R.react || []) if (!good(x, [...all, 'run']) || x.if === undefined) return `bad reaction ${x && x.do}`;
  const b = R.bag || {}; if (typeof b !== 'object' || Array.isArray(b)) return 'bad item'; const k = Object.keys(b); if (k.some(i => !own(A, i) || !A[i].item || !all.includes(i) || ![0, 1].includes(b[i]))) return 'bad item'; const n = k.filter(i => b[i]); if (n.filter(i => A[i].potion).length > LIMIT.bag.potions) return 'only one potion'; if (n.filter(i => A[i].bomb).length > LIMIT.bag.bombs) return 'only one bomb'; if (n.length > LIMIT.bag.total) return 'too many items';
  if (R.v === 2) { if (!arr(R.slots, 0, LIMIT.slots)) return 'too many slots'; const s = R.slots.filter(x => x !== null); if (new Set(s).size !== s.length) return 'the same button twice'; for (const x of s) if (typeof x !== 'string' || !all.includes(x) || A[x].item && !b[x] || A[x].trinket && x !== 'warmedallion' && x !== R.trinket) return `bad slot ${x}`; }
  return null;
};
const KIT = Object.fromEntries(Object.keys(CLASS).map(c => [c, defaults(c)]));

// ---------------------------------------------------------------- everything a screen needs each frame, with times as seconds left
// The wire calls the family "demon" for both pet classes. Only attach this
// to visible actors, never to a hidden opponent or that player's target.
const companionView = (F, f) => f.petKind ? {demon:f.petKind, pet:f.hp > 0 && f.petOff <= F.t} : {};
const view = (F, side, o = {}) => { // {lean:true} leaves out cd and can for the whole kit, which slots already cover
  const f = at(F, side), e = other(F, f), l = x => Math.max(0, (x || 0) - F.t), h = ccs(f).sort((p, q) => (HARD.includes(q.cc) - HARD.includes(p.cc)) || q.end - p.end)[0], cdOf = k => { const a = A[k]; return l(Math.max(f.cd[k] || 0, f.cd[a.group] || 0, a.potion ? f.cd.potion || 0 : 0, a.bomb ? f.cd.bomb || 0 : 0, a.tag === 'forbear' ? f.cd.forbear || 0 : 0)); };
  const lit = new Set(); for (const r of rules(f)) if (r.do !== 'run' && f.slots.includes(r.do) && !lit.has(r.do) && !((f.cd[r.do] || 0) > F.t + QUEUE) && fits(F, f, e, r) && can(F, f, r.do, true) && worth(F, f, r.do)) lit.add(r.do);
  const slot = k => { if (!k) return null; const alternate = k === 'mindcontrol' && F.foes && f === F.a && F.foes.find(m => m !== e && m.hp > 0 && !hard(m) && can(F, f, k, false, m));
    const w = alternate ? null : why(F, f, k); return {id:k, ...(support(F, f, A[k]) && {on:weakest(F).side}), cd:Math.max(cdOf(k), w === 'gcd' ? l(f.gcd) : 0), of:A[k].cd || (A[k].potion ? 120 : 0), can:w === null, why:w === 'none' || w === 'unknown' ? 'cd' : w === 'pet' ? 'target' : w === 'gcd' || w === 'busy' ? 'cd' : w, lit:lit.has(k)}; };
  const upcoming=peek(F,side);
  return {...companionView(F, f), ...(F.ally && {
    id:f.side, cls:f.cls, n:f.n, allyId:f === F.a ? 'p' : 'a', selected:F.selected, fixed:F.fixed,
    intent:isAway(F, f) ? f.intent || 'orders' : 'manual'
  }), hp:Math.ceil(f.hp), max:f.max, res:f.res, resName:f.resName, cp:f.cp, x:f.x, z:f.z, yaw:f.yaw, gcd:l(f.gcd), gcdLen:f.gcdLen, next:upcoming, nextWait:!!upcoming && !can(F,f,upcoming), flow:0, block:100, guard:false, stealth:f.stealth, stun:l(f.stun), slow:l(f.slow), root:l(f.root), shield:Math.round(f.shield), form:f.stealth ? 'stealth' : f.form, spec:f.spec, race:f.race,
    cc:h ? {kind:h.cc, id:h.id, left:l(h.end), of:h.of} : null, auras:Object.values(f.au).map(a => ({id:a.id, kind:a.cc || a.kind || (a.slow ? 'slow' : a.dot ? a.dot.per > 0 ? 'dot' : 'hot' : 'buff'), left:l(a.end), of:a.of, bad:!!a.bad, n:a.n || a.left || 0})), slots:f.slots.map(slot), trap:!!f.arm,
    cast:f.cast && {ab:f.cast.k, ...(F.ally && {on:f.cast.on}), left:l(f.cast.end), of:f.cast.end - f.cast.from, chan:!!f.cast.chan}, windup:f.wind && {ab:f.wind.k, left:l(f.wind.end), of:f.wind.end - f.wind.from}, busy:!!(f.cast || f.wind), away:isAway(F, f), bag:{...f.bag}, target:F.foes ? (f === F.ally ? f.focus : F.b.side) : null, foes:F.foes ? F.foes.filter(m => m !== f && !m.stealth && (m.hp > 0 || !m.lost && F.t - m.died < .3)).map(m => { const c = ccs(m).sort((p, q) => HARD.includes(q.cc) - HARD.includes(p.cc) || q.end - p.end)[0]; return {id:m.side, ...(m.spawnId && {spawnId:m.spawnId}), n:m.n, type:m.mob || 'player', ...(!m.mob && {form:m.form, ...companionView(F, m)}), cls:m.mob ? undefined : m.cls, i:m.i, kind:m.kind, level:m.level, elite:m.elite, leader:!!m.leader, hp:Math.ceil(m.hp), max:m.max, x:m.x, z:m.z, yaw:m.yaw, dist:dist(f, m), cc:c ? {kind:c.cc, id:c.id, left:l(c.end), of:c.of} : null, auras:Object.values(m.au).map(a => ({id:a.id, kind:a.cc || a.kind || (a.slow ? 'slow' : a.dot ? a.dot.per > 0 ? 'dot' : 'hot' : 'buff'), left:l(a.end), of:a.of, bad:!!a.bad, n:a.n || a.left || 0})), cast:m.cast && {ab:m.cast.k, ...(F.ally && {on:m.cast.on}), left:l(m.cast.end), of:m.cast.end - m.cast.from, chan:!!m.cast.chan}, target:m === (f === F.ally ? e : F.b), ...(F.ally && {aim:m.aim}), ...(F.chapter && {call:m.hp > 0 ? l(m.call) : 0}), dead:m.hp <= 0, running:!!m.running}; }).filter(Boolean) : null, cues:F.foes ? F.coming.map(c => ({id:c.id, x:c.x, z:c.z, left:l(c.at)})) : null, ...(o.lean ? {} : {cd:Object.fromEntries(f.kit.map(k => [k, cdOf(k)])), can:Object.fromEntries(f.kit.map(k => [k, can(F, f, k)]))})};
};
const run = (F, act) => { while (!F.over) { if (act) act(F); step(F); } return F; };
root.Combat = {unlock, learned, trainedPlan, cooldowns, A, CLASS, RACE, HOME, TUNE, HUNT, TREE, GROUP, IF, KIT, KITS, STEP, QUEUE, REACH, CAST_LEEWAY, HARD, AWAY, SKILL, LIMIT, ITEMS, TRINKETS, make, start, step, run, press, select, move, hold, flee, check, upgrade, defaults, options, abilities, MOB, mob, hunt, openingOptions, openHunt, cue, join, contact, face, target, result, save, load, actor, at, isAway, peek, view, companionView, moveSpeed, can, why, worth, dist, behind, facing, test, think};
if (typeof module !== 'undefined') module.exports = root.Combat;
})(typeof globalThis !== 'undefined' ? globalThis : this);
