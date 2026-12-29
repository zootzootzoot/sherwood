// All 27 WoW Forever talent trees (launch-season values, max rank).
// Line format: row|name|ranks|effects at max rank|what it does in Forever at max rank
// Effects scale linearly with ranks. No effects = the talent has nothing to act on in idle combat yet.
{
const G = globalThis.WI = globalThis.WI || {};
const T = {};
T.warrior = {Arms:`
1|Improved Heroic Strike|3|rcost.Heroic Strike=3|Heroic Strike costs 3 less Rage
1|Deflection|5|parry=5|+5% Parry
1|Improved Rend|3|ab.Rend=35|+35% Rend bleed damage
2|Improved Charge|2|pullrage=6|Charge generates 6 more Rage
2|Improved Tactical Mastery|3|pullrage=5|Keep up to 15 more Rage when changing stance
2|Improved Overpower|2|abc.Overpower=50|+50% Overpower critical chance
3|Anger Management|1|rps=.33|1 Rage every 3 sec in combat
3|Deep Wounds|3|deep=60|Crits cause a bleed for 60% weapon damage over 12 sec
4|Spearing Strike|1|learn|Instant strike for 75% weapon damage that generates 15 Rage
4|Two-Handed Weapon Specialization|3|two=6|+6% damage with two-handed weapons
4|Impale|2|cdm=20|+20% critical damage bonus
5|Bloodthrill|2|opproc=20|20% chance to enable Overpower when you hit a target with Rend
5|Sweeping Strikes|1|aoe=8|Next 5 melee hits strike a second enemy
5|Weaponmaster|5|crit=3,phys=2|Axe and Polearm +5% crit; Mace and Staff ignore 15% armor; Sword 5% extra attacks
6|Improved Slam|2|cd.Slam=5,ct.Slam=.5|Slam cooldown 5 sec shorter, 0.5 sec faster
6|Improved Hamstring|3||15% chance to immobilize for 5 sec
7|Mortal Strike|1|learn|150% weapon damage plus a flat bonus; halves healing on the target`,
Fury:`
1|Booming Voice|5|rcost.Battle Shout=2.5|+50% Shout area, 25% cheaper Shouts
1|Cruelty|5|crit=5|+5% melee critical chance
2|Lingering Rage|5|pullrage=6|Rage takes 10 sec longer to decay
2|Unbridled Wrath|5|ragehit=.6|60% chance for 1 extra Rage per melee hit
3|Furious Precision|3|ohhit=10|+10% off-hand hit
3|Piercing Howl|1||Slows nearby enemies by 50%
3|Blood Craze|3|hregen=.25|Regenerate 3% health after a crit or heavy hit
3|Enrage|5|phys=9|Up to +25% physical damage for 12 sec after being hit
4|Dual Wield Specialization|5|oh=25|+25% off-hand damage, +50% off-hand Rage
4|Reckless Swings|1|learn|Next 4 melee hits generate 5 more Rage
4|Improved Execute|2|rcost.Execute=5|Execute costs 5 less Rage
5|Improved Berserker Rage|2|pullrage=4|Berserker Rage gives 10 more Rage
5|Death Wish|1|learn|+20% physical damage for 30 sec
5|Gore Drinker|2|hregen=.3|Next 3 melee hits each restore 1% health
5|Improved Intercept|2|speed=3|Intercept cooldown 10 sec shorter
6|Improved Whirlwind|2|cd.Whirlwind=2,ab.Whirlwind=30|Whirlwind cooldown 2 sec shorter, +30% to the closest enemy
6|Flurry|3|flurry=30|+30% attack speed for 3 swings after a crit
7|Bloodthirst|1|learn|45% of Attack Power as damage plus movement speed`,
Protection:`
1|Improved Bloodrage|2|pullrage=5|+50% Rage from Bloodrage
1|Shield Specialization|5|block=5,rageblock=5|+5% block; blocks generate 5 Rage
1|Iron Will|3|dr=1|Stuns and Fears last 15% less
2|Anticipation|5|def=20|+20 Defense
2|Improved Revenge|3|ab.Revenge=60|+60% Revenge damage
2|Improved Thunder Clap|3||Thunder Clap costs 6 less Rage
3|Last Stand|1|hp=5|+30% maximum health for 20 sec
3|Master of Defense|2|rageblock=2|Dodges and parries generate 5 Rage with a shield
3|Improved Disarm|3||Disarm cooldown 20 sec shorter
3|Defiance|3|threat=20|+20% threat with a shield
4|Improved Sunder Armor|3||Sunder Armor costs 3 less Rage
4|Vanguard|1|speed=3|Charge usable in Defensive Stance
4|Improved Shield Bash|2|dr=1|Shield Bash silences for 3 sec
5|Improved Shield Wall|2|cd.Shield Wall=660|Shield Wall cooldown 11 min shorter
5|Concussion Blow|1|dr=4|Stuns for 5 sec
5|Focused Rage|3|rcostall=3|Offensive abilities cost 3 less Rage
6|Bastion|5|shdmg=10|+10% physical damage with a shield
7|Shield Slam|1|learn|Heavy shield strike with high threat`};
T.paladin = {Holy:`
1|Spiritual Focus|5|castkeep=70|70% chance heals lose no cast time when hit
1|Divine Strength|5|pstr=10|+10% Strength
2|Healing Light|3|heal=12|+12% healing
2|Reverence|2|regen=30|30% mana regeneration while casting
2|Improved Seals|5|ab.Judgement=15,seal=15|+15% Seal and Judgement damage
2|Purifying Power|2|cdp.Exorcism=33|Exorcism cooldown 33% shorter
3|Divine Favor|1|heal=4|Next heal is a guaranteed crit
3|Illumination|5|healcost=25|Crit heals refund 70% of their cost
3|Holy Conduit|2|cost.Consecration=40,cost.Exorcism=40,cost.Hammer of Wrath=40|Those spells cost 40% less
4|Divine Precision|2|shit=8|+8% Holy hit
4|Infusion of Light|2|ct.Holy Light=.5|Holy Shock crits speed up Holy Light by 1 sec
4|Oath of Light|1|heal=5|Boosts your healing on one sworn ally for an hour
5|Consecrated Ground|2|d.Holy=4|+10% Holy damage to enemies in Consecration
5|Holy Shock|1|learn|Instant Holy damage or healing
5|Boundless Light|2|heal=4|+30% Holy Shock crit on allies
6|Holy Power|5|heal=8|+50% critical healing bonus
7|Light's Vigil|1|heal=10|Next Holy Shock heals the whole party`,
Protection:`
1|Divine Intellect|5|pint=10|+10% Intellect
1|Redoubt|5|block=9|Melee hits can grant +30% block
2|Precision|3|hit=3|+3% hit
2|Guardian's Favor|2||Better Blessing of Protection and Freedom
2|Sacred Duty|2|dr=2|Divine Shield and Templar's Bulwark 60 sec sooner
3|Templar's Bulwark|1|dr=4|Absorbs 100% of maximum health for 8 sec
3|Improved Hammer of Justice|3|dr=1|Stun cooldown 15 sec shorter
3|Shield Specialization|2|blockv=30,manablock=4|+30% block value; blocks restore 4% mana
3|Toughness|5|armorp=10|+10% armor from items
4|Swift Judgement|1|learn|Uses your Seal's judgement without consuming it
4|Improved Righteous Fury|3|dr=12|12% less damage taken with Righteous Fury
4|Anticipation|5|def=20|+20 Defense
5|Stoicism|2||Stuns last 20% less
5|Holy Shield|1|learn|+30% block, Holy damage on each block
5|Reckoning|5|haste=5|Blocks and crits store extra attacks
6|Iron Creed|3|threat=30,dr=4|Holy Strike adds threat and cuts damage taken by 6%
7|Shieldsworn|1|cd.Holy Strike=4|Holy Strike cooldown 4 sec shorter; procs Holy Shield`,
Retribution:`
1|Deflection|5|parry=5|+5% Parry
1|Benediction|5|cost=10|Instant casts cost 10% less
2|Improved Judgement|2|cd.Judgement=2|Judgement cooldown 2 sec shorter
2|Conviction|3|crit=6,scrit=6|+6% critical chance
2|Sanctified Judgement|3|cost.Seal of Command=60,cost.Seal of Righteousness=60|Judgement returns 60% of the Seal's mana
3|Vindication|3|dr=4|Reduces the target's Attack Power
3|Unyielding Faith|2||Fear lasts 30% less
3|Seal of Command|1|learn|Chance on hit for 70% weapon damage as Holy
3|Pursuit of Justice|2|speed=15|+15% movement and mounted speed
4|Eye for an Eye|2|thornp=3|Reflects 10% of critical damage taken
4|Sacred Arbiter|1|ab.Holy Strike=20|Holy Strike +20% damage
4|Two-Handed Weapon Specialization|3|two=6|+6% Physical and Holy damage
5|Turn Evil|2|vs.Undead=2|Turn Undead affects Demons
5|Repentance|1|dr=2|Incapacitates humanoids for 6 sec
5|Vengeance|3|dmg=12|+3% damage after a crit, stacking 5 times
6|Champion of the Light|5|spint=60|Spell damage equal to 60% of Intellect
7|Unsealed Wrath|1|dmg=6|Melee attacks store your Seal up to 3 times`};
T.hunter = {'Beast Mastery':`
1|Deadly Aspects|5|haste=6|10% chance for +30% attack speed for 12 sec
1|Endurance Training|5|dr=3|+15% pet Health and Armor
2|Focused Fire|2|dmg=2|+2% damage while your pet is active
2|Improved Aspect of the Monkey|3|dodge=6|+6% Dodge
2|Improved Revive Pet|2||Pet returns faster with more health
3|Pathfinding|2|speed=6|+6% Aspect of the Cheetah speed
3|Bestial Swiftness|1|speed=4|+30% pet speed
3|Unleashed Fury|5|pet=15|+15% pet and hawk damage
4|Improved Mend Pet|2|dr=1|Mend Pet cleanses and costs 20% less
4|Ferocity|5|pet=10|+10% pet and hawk crit
4|Summon Hawk|1|learn|A hawk strikes for 18 sec, up to 2 at once
5|Spirit Bond|2|hregen=.2|Regenerate 1% health every 5 sec
5|Intimidation|1|dr=2|Pet stuns for 3 sec
5|Bestial Discipline|2|pet=5,regen=50|Faster pet Focus, 50% mana regeneration while casting
6|Frenzy|5|pet=20|Pet crits grant it +30% attack speed
7|Bestial Wrath|1|learn|+50% pet damage for 18 sec`,
Marksmanship:`
1|Hawk Eye|3|speed=3|+6 yards range
1|Improved Concussive Shot|5|dr=3|20% chance to stun
1|Lethal Attacks|5|crit=5|+5% crit
2|Improved Stings|3|ab.Serpent Sting=20|+20% Serpent Sting damage
2|Efficiency|5|cost=15|Shots and Stings cost 15% less
2|Careful Aim|5|apint=100|Attack Power equal to 100% of Intellect
3|Rapid Killing|2|cd.Rapid Fire=120,ab.Aimed Shot=8|Rapid Fire 2 min sooner; +20% next Shot after a kill
3|Improved Arcane Shot|5|cd.Arcane Shot=1.5|Arcane Shot cooldown 1.5 sec shorter
3|Lone Wolf|1|lone=15|+15% damage without a pet (your pet is dismissed)
4|Trueshot Aura|1|ap=90|+90 Attack Power for the party
4|Mortal Shots|5|cdm=30|+30% ranged critical damage
5|Rapid Recuperation|2|regen=30|Mana regeneration after Rapid Fire
5|Barrage|3|ab.Multi-Shot=15,ab.Aimed Shot=15|+15% Multi-Shot and Aimed Shot
5|Scatter Shot|1|dr=2|Disorients for 4 sec
6|Ranged Weapon Specialization|5|phys=5|+5% ranged weapon damage
7|Sniper Shot|1|learn|Long-range shot; extends your next 3 Shots`,
Survival:`
1|Improved Tracking|5|dmg=5|+5% damage to tracked creature types
1|Deflection|5|parry=5|+5% Parry
2|Entrapment|5|dr=2|Traps hold enemies for 5 sec
2|Savage Strikes|2|crit=4|+4% melee crit
2|Survivalist|5|hp=10|+10% Health
2|Improved Wing Clip|3||20% chance to immobilize
3|Clever Traps|2|ab.Immolation Trap=30|+30% trap damage
3|Surefooted|3|hit=3|+3% hit
3|Deterrence|1|dodge=3|+25% Dodge and Parry for 10 sec
4|Survival Tactics|2|shit=10|+10% trap hit
4|Predator's Edge|5|cdm=30,oh=50|+30% melee crit damage, +50% off-hand damage
4|Counterattack|1|phys=3|Strikes back after a parry
5|Resourcefulness|2|cost=40|Traps and melee abilities cost 60% less
5|Expose Prey|2|ab.Mongoose Bite=25|Mongoose Bite procs on marked targets
5|Survivalist's Discipline|2|cd.Immolation Trap=12|Trap cooldown 40% shorter
5|Strider Kick|1|learn|100% weapon damage and +30% speed
6|Lightning Reflexes|5|pagi=15|+15% Agility
7|Lacerating Strikes|1|ab.Mongoose Bite=40|Mongoose Bite bleeds for 40% of its damage`};
T.rogue = {Assassination:`
1|Improved Gouge|3|dr=1|Gouge lasts 1.5 sec longer
1|Remorseless Attacks|2|crit=2|+40% crit on the next attack after a kill
1|Malice|5|crit=5|+5% crit
2|Ruthlessness|3|cpfin=60|Finishers have a 60% chance to add a Combo Point
2|Improved Expose Armor|2||Expose Armor costs 10 less Energy
2|Improved Slice and Dice|3|dur.Slice and Dice=45|+45% Slice and Dice duration
3|Vigor|2|energy=4|+10 maximum Energy
3|Blood Splatter|1|ab.Rupture=37|Rupture lasts 6 sec longer
3|Lethality|2|cdm=20|+20% crit damage bonus
4|Vile Poisons|5|poison=20|+20% poison damage
4|Cold Blood|1|learn|+100% crit on the next attack
4|Improved Poisons|5|poison=33|+10% poison apply chance
5|Relentless Strikes|5|relent=20|Finishers can restore 25 Energy, 20% per Combo Point
5|Venom|1|poison=20|Shank boosts poisons for 6 sec
5|Improved Kidney Shot|2|dmg=2|Stunned targets take 10% more damage
6|Seal Fate|3|sealfate=100|Crits add an extra Combo Point
7|Mutilate|1|learn|Strikes with both weapons, +50% against poisoned targets`,
Combat:`
1|Coup de Grace|3|ab.Eviscerate=20,ab.Death Mark=20|+20% Eviscerate and Death Mark
1|Efficient Strikes|2|rcost.Sinister Strike=5,rcost.Hemorrhage=5|5 less Energy
1|Lightning Reflexes|5|dodge=5|+5% dodge
2|Puncturing Wounds|3|abc.Backstab=30,abc.Mutilate=15|Backstab +30% crit, Mutilate +15%
2|Deflection|3|parry=6|+6% parry
2|Precision|3|hit=3|+3% hit
2|Improved Sprint|2|speed=4|Sprint removes snares
3|Endurance|2|cdp.Evasion=60,speed=3|Sprint and Evasion 60% sooner
3|Riposte|1|learn|150% weapon damage after a parry
3|Composure|2|energy=4|Poised abilities cost 10 less Energy
4|Improved Kick|2|dr=1|Kick silences for 2 sec
4|Flawless Execution|1|rcost.Eviscerate=15|Eviscerate costs 15 less Energy
4|Weapon Expertise|2|expert=2|2% less chance to be dodged or parried
4|Aggression|3|ab.Sinister Strike=30,ab.Eviscerate=30|+30% Sinister Strike and Eviscerate
5|Dual Wield Specialization|2|oh=100|+100% off-hand damage
5|Blade Flurry|1|learn|+20% attack speed and cleave for 15 sec
5|Hack and Slash|5|haste=5|Extra attacks, crit or armor ignore by weapon type
6|Flash of Steel|5|rcost.Shank=15,cd.Shank=2|Shank refunds 15 Energy, cooldown 2 sec shorter
7|Adrenaline Rush|1|learn|+100% Energy regeneration for 15 sec`,
Subtlety:`
1|Setup|3|cpdodge=45|45% chance for a Combo Point after a dodge
1|Master of Deception|3||Enemies detect you as 3 levels lower
1|Opportunity|5|ab.Backstab=20,ab.Mutilate=20|+20% Backstab, Ambush, Garrote and Mutilate
2|Dirty Deeds|2||Cheap Shot and Garrote cost 20 less Energy
2|Camouflage|3|speed=5|Faster in stealth
2|Improved Ambush|3|crit=1|+45% Ambush crit
2|Dirty Tricks|2||Sap and Blind cost half
3|Initiative|3|pullcp=1|Openers add an extra Combo Point
3|Premeditation|1|pullcp=2|Adds 2 Combo Points before a fight
3|Serrated Blades|3|arpen=9,ab.Rupture=30|Ignore 9% armor, +30% Rupture
4|Elusiveness|2||Vanish and Blind 90 sec sooner
4|Ghostly Strike|1|learn|125% weapon damage and +15% dodge
4|Quick Getaway|2|speed=5|+30% movement after Sapping
5|Heightened Senses|2|dr=1|4% less chance to be hit by spells
5|Preparation|1|dr=1|Resets your other cooldowns
5|Hemorrhage|1|learn|145% weapon damage; boosts Rupture
6|Boot Knife|5|shankcp=2|Shank always adds 2 Combo Points
7|Death Mark|1|learn|Stores your damage, then deals it all at once`};
T.priest = {Discipline:`
1|Power in Light|5|ab.Smite=10,ab.Penance=10|+10% to targets with Holy Fire or Shadow Word: Pain
1|Wand Specialization|2|wand=25|+25% wand damage
1|Twin Disciplines|5|dot=5,heal=5|+5% instant damage and healing
2|Silent Resolve|3||30% less threat
2|Holy Precision|3|shit=18|+18% Holy hit
2|Mental Strength|5|pint=10|+10% Intellect
2|Martyrdom|2|castkeep=60|Focused Casting after being crit
3|Mental Agility|3|cost=6|Instants cost 10% less
3|Inner Focus|1|cost=2|Next spell is free with +25% crit
3|Improved Power Word: Shield|3|absorb=20|+20% shield absorb
3|Meditation|3|regen=50|50% mana regeneration while casting
4|Improved Inner Fire|3|armorp=15|+45% Inner Fire armor
4|Improved Mana Burn|2||Mana Burn casts 1 sec faster
4|Soul Warding|1|cd.Power Word: Shield=4,cost.Power Word: Shield=60|Shield 4 sec sooner and 60% cheaper
5|Penance|1|learn|Channelled Holy damage or healing
5|Renewed Hope|5|heal=5|+10% crit on shielded targets
6|Divine Aegis|3|heal=6|Crit heals also shield
7|Power Infusion|1|learn|+20% spell damage and healing for 15 sec`,
Holy:`
1|Twilight Focus|3|castkeep=70|70% chance to lose no cast time when hit
1|Improved Renew|3|ab.Renew=15|+15% Renew
1|Holy Specialization|5|scrit=5|+5% Holy crit
2|Spell Warding|5|dr=4|10% less spell damage taken
2|Divine Fury|5|ct.Smite=.5,ct.Holy Fire=.5|Smite, Holy Fire and Heals 0.5 sec faster
3|Holy Nova|1|heal=3|Instant area damage and healing
3|Blessed Recovery|3|hregen=.3|Heals 25% of damage taken over 6 sec
3|Inspiration|3|dr=2|Crit heals raise armor by 25%
4|Holy Reach|2||+20% range
4|Improved Healing|3|healcost=15|Heals cost 15% less
4|Searing Light|2|d.Holy=5|+5% Holy damage
4|Holy Binding|1|heal=4|Half of Flash Heal also heals you
5|Litany of Light|2|regen=10|Mana back when you alternate heals
5|Spirit of Redemption|1||A 15 sec healing form on death
5|Spiritual Guidance|5|healspi=25,spspi=8|25% of Spirit to healing, 8% to damage
6|Spiritual Healing|3|heal=10|+10% healing
7|Prayer of Mending|1|heal=10|A heal that jumps up to 5 times`,
Shadow:`
1|Shadow Focus|5|shit=5|+5% Shadow hit
1|Blackout|5|dr=4|10% chance to stun
1|Spirit Tap|5|mkill=6|+100% Spirit for 15 sec after a kill
2|Improved Mind Blast|5|cd.Mind Blast=2.5|Mind Blast 2.5 sec sooner
2|Improved Shadow Word: Pain|2|ab.Shadow Word: Pain=33|Lasts 6 sec longer
2|Shadow Reach|2|speed=2|+20% range
3|Improved Psychic Scream|2|dr=1|Psychic Scream 4 sec sooner
3|Mind Flay|1|learn|Channelled Shadow damage that slows
3|Improved Mind Flay|2|ab.Mind Flay=25|Each tick hits harder than the last
4|Dark Inspiration|5|pspi=15|+15% Spirit after Mind Blast
4|Vampiric Embrace|1|learn|Heals you for 20% of your Shadow damage
4|Shadow Weaving|3|d.Shadow=12|+3% Shadow damage per stack, up to 5
5|Silence|1|dr=1|Silences for 5 sec
5|Devouring Contagion|2|cost.Devouring Plague=50|Devouring Plague costs half and spreads
6|Early Demise|2|abc.Shadow Word: Death=30|+30% crit at or below 20% health
6|Darkness|5|d.Shadow=10|+10% Shadow damage
7|Shadowform|1|learn|+10% Shadow damage, half cost, +100% Shadow crit bonus`};
T.shaman = {Elemental:`
1|Convection|5|cost=8|Shocks and Lightning cost 10% less
1|Concussion|5|ab.Lightning Bolt=5,ab.Chain Lightning=5,ab.Earth Shock=5|+5% Lightning and Earth Shock
2|Elemental Devastation|3|crit=4|+9% melee crit after spell crits
2|Reverberation|5|cd.Earth Shock=1,cd.Flame Shock=1|Shocks 1 sec sooner
2|Elemental Alacrity|3|ct.Lightning Bolt=.5,ct.Chain Lightning=.5|Lightning casts 0.5 sec faster
2|Call of Flame|3|ab.Flame Shock=40|+15% Fire damage, Flame Shock 9 sec longer
3|Elemental Focus|1|cost=10|10% chance for a free damage spell
3|Elemental Warding|3|dr=4|10% less elemental damage taken
4|Trial by Fire|2|d.Fire=5|+20% Fire Nova damage
4|Eye of the Storm|3|castkeep=70|70% chance to lose no cast time when hit
4|Earthbound|1|dr=2|Earthbind immobilizes
5|Elemental Reach|2|speed=2|+6 yards range
5|Call of Thunder|1|abc.Lightning Bolt=5,abc.Chain Lightning=5,cost.Lightning Bolt=50,cost.Chain Lightning=50|Lightning +5% crit and half cost
5|Lightning Overload|3|ab.Lightning Bolt=15,ab.Chain Lightning=15|30% chance for a second half-damage cast
6|Elemental Fury|5|scdm=100|+100% elemental crit damage bonus
7|Lightning Mastery|1|learn|Faster Lightning Bolt, no Chain Lightning cooldown`,
Enhancement:`
1|Earth's Grasp|2|dr=1|+50% Stoneclaw health
1|Thundering Strikes|5|crit=5,scrit=5|+5% crit with spells and attacks
1|Ancestral Knowledge|5|pint=10|+10% Intellect
2|Guardian Totems|2|dr=2|+20% Stoneskin reduction
2|Mental Dexterity|3|apint=100|Attack Power equal to 100% of Intellect
2|Improved Lightning Shield|3|ab.Lightning Shield=15|+15% orb damage
3|Elemental Weapons|3|wf=40,imb=20|Rockbiter +20%, Windfury +40%
3|Shamanistic Focus|1|cost.Earth Shock=45,cost.Flame Shock=45,cost.Lightning Shield=45|Shocks cost 45% less
3|Anticipation|3|dodge=6|+6% dodge
4|Toughness|5|psta=10|+10% Stamina
4|Flurry|5|flurry=30|+30% attack speed for 3 swings after a crit
4|Stormstrike|1|learn|Instant weapon strike; next Nature spells +20%
4|Improved Ghost Wolf|2|speed=8|Ghost Wolf 3 sec faster and usable indoors
5|Spirit Weapons|1|parry=5|Lets you parry
5|Mental Quickness|2|spint=30|Spell damage equal to 30% of Intellect
5|Improved Stormstrike|2|regen=40|Mana regeneration after Stormstrike
6|Maelstrom Weapon|5|maelstrom=100,shit=9|Melee hits charge up an instant Lightning Bolt
7|Rage of the Farseer|1|learn|+30% attack speed for 25 sec`,
Restoration:`
1|Improved Healing Wave|5|ct.Healing Wave=.5|Healing Wave 0.5 sec faster
1|Tidal Focus|5|healcost=10,hit=5,shit=5|Heals cost 10% less; +5% hit
2|Mindfulness|3|regen=50|50% mana regeneration while casting
2|Natural Grace|3||15% less spell threat
2|Totemic Focus|5|cost=3|Totems cost 25% less
2|Improved Reincarnation|2|hp=4|+4% maximum health
3|Ancestral Healing|3|dr=2|Heal crits raise armor by 25%
3|Healing Focus|3|castkeep=70|70% chance to lose no cast time when hit
3|Water Shield|1|mp5p=1|Globes restore mana
4|Tidal Mastery|5|heal=4|+5% heal crit
4|Restorative Totems|5|mp5p=.4,heal=2|Stronger Mana Spring and Healing Stream
4|Mana Tide Totem|1|mp5p=.8|Restores mana to the group
5|Healing Way|3|ab.Healing Wave=25|+25% Healing Wave
5|Nature's Swiftness|1|heal=3|Next Nature spell is instant
6|Purification|5|heal=10,ct.Healing Wave=.5|+10% healing, Healing Wave 0.5 sec faster
7|Riptide|1|learn|Heals over 15 sec and boosts Chain Heal`};
T.mage = {Arcane:`
1|Wand Specialization|2|wand=25|+25% wand damage
1|Improved Channeling|5|castkeep=100|Never lose cast time on damage while channelling
1|Arcane Resilience|3|armorint=75|Armor equal to 75% of Intellect
2|Arcane Subtlety|2|shit=2|-15 target resistance
2|Magic Absorption|2|dr=2|+10 resistances
2|Arcane Concentration|5|cost=10|10% chance for a free spell
2|Missile Barrage|2|ab.Arcane Missiles=20,cost.Arcane Missiles=30|Free, double-speed Arcane Missiles procs
3|Arcane Geometry|2||+6 yards Arcane range
3|Arcane Impact|3|abc.Arcane Blast=6,abc.Arcane Missiles=6,abc.Arcane Wrath=6|+6% Arcane crit
3|Arcane Blast|1|learn|Each cast raises spell damage by 12% of Intellect
4|Arcane Shielding|2|dr=2|Mana Shield loses 33% less mana
4|Improved Counterspell|2|dr=1|Counterspell silences for 4 sec
4|Arcane Meditation|3|regen=50|50% mana regeneration while casting
4|Arcane Wrath|1|learn|Big Arcane hit that scales with maximum Mana
5|Presence of Mind|1|haste=1|Next spell is instant
5|Arcane Mind|5|pint=10,scdm=40|+10% Intellect, +100% Arcane crit bonus
6|Arcane Instability|3|dmg=3,scrit=3|+3% spell damage and crit
7|Arcane Power|1|learn|+30% damage and cost for 15 sec`,
Fire:`
1|Incineration|5|abc.Fire Blast=10,abc.Ice Lance=10,abc.Arcane Blast=10,abc.Scorch=10|+10% crit on those spells
1|Accelerant|5|ct.Fireball=.5,ct.Arcane Wrath=.5|0.5 sec faster casts
2|Ignite|5|ignite=40|Fire crits burn for 40% more over 4 sec
2|Flame Throwing|2|speed=2|+6 yards Fire range
2|Impact|3|dr=3|10% chance to stun
3|Burning Soul|3|castkeep=70|70% chance to lose no cast time when hit
3|Improved Flamestrike|3||+15% Flamestrike crit
3|Pyroblast|1|learn|A huge opening fireball
3|Improved Fire Blast|2|cd.Fire Blast=2|Fire Blast 2 sec sooner
4|Improved Scorch|3|scorch=15|Scorch adds 3% Fire damage per stack, up to 5
4|Improved Fire Ward|2|dr=1|Fire Ward reflects 20%
4|Heating Up|1|ct.Pyroblast=2.5|Pyroblast casts up to 75% faster after Fire crits
4|Master of Elements|3|cost=6|Crits refund 30% of base mana
5|Critical Mass|3|abc.Fireball=6,abc.Pyroblast=6,abc.Scorch=6,abc.Fire Blast=6|+6% Fire crit
5|Blast Wave|1|aoe=6|Fire burst that slows
6|Fire Power|3|d.Fire=9|+3% Fire damage per Fire effect on the target
7|Combustion|1|learn|Stacking Fire crit until 3 crits land`,
Frost:`
1|Frost Warding|2|absorb=20|+20% Ice Barrier absorb
1|Improved Frostbolt|5|ct.Frostbolt=.5|Frostbolt 0.5 sec faster
1|Precision|3|shit=6|+6% spell hit
2|Ice Shards|5|scdm=100|+100% Frost crit damage bonus
2|Frostbite|3|freeze=15|15% chance to freeze a chilled target
2|Improved Frost Nova|2|dr=2|Frost Nova 4 sec sooner
2|Permafrost|3|dr=2|Longer, stronger chills
3|Frost Channeling|3|cost.Frostbolt=15,cost.Ice Lance=15|Frost costs 15% less
3|Improved Blizzard|3||Blizzard slows by 40%
3|Ice Lance|1|learn|Instant; quadruple damage to frozen targets
4|Arctic Reach|2|speed=2|+20% Frost range
4|Ice Block|1|dr=3|10 sec of immunity
4|Shatter|3|shatter=50|+50% crit against frozen targets
5|Improved Cone of Cold|3||+35% Cone of Cold
5|Cold Snap|1|dr=1|Resets Frost cooldowns
5|Fingers of Frost|2|freeze=15|15% chance to treat the target as frozen
6|Winter's Chill|5|d.Frost=7|Raises spell damage taken by the target
7|Ice Barrier|1|learn|Absorbs damage and adds 15% Frost damage`};
T.warlock = {Affliction:`
1|Improved Life Tap|2|ab.Life Tap=20|+20% Life Tap mana
1|Suppression|5|shit=5|+5% hit
1|Improved Corruption|5|ab.Corruption=10|Instant Corruption, +10% damage
2|Grim Reach|2|speed=2|+20% Affliction range
2|Soul Harvest|2|mkill=5|Faster mana after a kill
2|Improved Drains|3|ab.Drain Life=20|+20% drain effects
3|Improved Bane of Agony|2|ab.Bane of Agony=10|+10% Bane of Agony
3|Fel Concentration|3|castkeep=70|70% chance to lose no cast time when hit
3|Amplify Curse|1|ab.Bane of Agony=7|+50% on your next curse
3|Pandemic|3|dotcdm=100|Damage over time crits for double
4|Malevolence|5|scrit=5|+5% Shadow crit
4|Nightfall|2|ab.Shadow Bolt=12|4% chance for an instant Shadow Bolt
4|Curse of Exhaustion|1|dr=2|Slows by 30%
5|Siphon Life|1|learn|Drains health for 30 sec
5|Soul Siphon|3|ab.Drain Life=36,ab.Wrack=20|Drains gain 12% per Affliction effect
6|Shadow Mastery|5|d.Shadow=10|+10% Shadow damage
7|Wrack|1|learn|Channelled Shadow damage that speeds up your other effects`,
Demonology:`
1|Improved Health Funnel|2|dr=1|+40% Health Funnel
1|Improved Imp|3|pet=8|+30% Firebolt
1|Demonic Embrace|5|psta=15|+15% Stamina
1|Unholy Power|5|pet=10|+10% demon damage
2|Demonic Aegis|2|armorp=15|+30% Demon Skin
2|Improved Voidwalker|3|dr=3|+30% Voidwalker spells
2|Fel Vitality|3|pmana=15|+15% mana for you and your demon
2|Demonic Energies|2|dr=2|Your spells heal your demon
3|Improved Sayaad|3|pet=5|+30% Succubus and Incubus spells
3|Demonic Sacrifice|1|learn|Sacrifice a demon for a 2 hour buff
3|Master Summoner|2||Summons 4 sec faster and 40% cheaper
4|Decimation|2|cdp.Soul Fire=90,exec=12|Soul Fire 90% sooner; +12% damage to low-health targets
4|Fel Domination|1||Next summon is nearly instant
4|Demonic Brand|3|pet=15|Your spells brand targets for extra demon damage
5|Improved Felhunter|3|dr=1|+30% Felhunter effects
5|Soul Link|1|dr=20,dmg=3|Your demon takes 30% of your damage; +3% damage
5|Demonic Knowledge|3|splvl=100|Spell damage equal to your level
6|Master Demonologist|5|dmg=10|+10% damage, by demon type
7|Demonic Pact|1|pet=15,dmg=4|Keep your sacrifice bonus with a new demon out`,
Destruction:`
1|Destructive Reach|2|speed=2|+20% Destruction range
1|Improved Shadow Bolt|5|d.Shadow=10|Crits raise Shadow damage taken by 20%
1|Bane|5|ct.Shadow Bolt=.5,ct.Immolate=.5,ct.Incinerate=.5,ct.Soul Fire=2|Faster casts
2|Molten Skin|5|dr=10|10% less damage taken
2|Cataclysm|3|cost=9|Destruction costs 9% less
2|Aftermath|5|ab.Immolate=20|+50% initial Immolate damage
3|Ruin|5|scdm=100|+100% Destruction crit bonus
3|Shadowburn|1|learn|Instant finishing blow
4|Intensity|3|castkeep=70|70% chance to lose no cast time when hit
4|Agonizing Flames|3|d.Fire=9|+9% Destruction damage
4|Conflagrate|1|learn|Consumes Immolate for a burst
5|Pyroclasm|2|dr=2|26% chance to stun
5|Bane of Havoc|1|aoe=5|15% of your damage hits a second target
5|Fire and Brimstone|3|abc.Conflagrate=24|+24% Conflagrate crit
6|Shadow and Flame|5|d.Shadow=8,d.Fire=8|Conflagrate and Shadowburn boost Shadow and Fire
7|Incinerate|1|learn|+25% damage against Immolated targets`};
T.druid = {Balance:`
1|Starlight Wrath|5|ct.Wrath=.5,ct.Starfire=.5,cost.Wrath=50|Wrath and Starfire 0.5 sec faster, Wrath half cost
1|Genesis|5|dot=10|+10% periodic damage and healing
2|Moonglow|3|cost=25|Damage spells cost 25% less
2|Moon and Stars|2|ab.Moonfire=10,castkeep=40|+10% Moonfire; Starfire cannot be delayed
2|Nature's Majesty|2|scrit=4,crit=4|+4% spell and melee crit
2|Nature's Reach|2|shit=4,speed=2|+20% range, +4% hit
3|Improved Entangling Roots|3|dr=2|+75% Roots damage
3|Nature's Splendor|1|ab.Moonfire=25,ab.Insect Swarm=16|Moonfire 3 sec longer, Insect Swarm 2 sec
4|Insect Swarm|1|learn|Nature damage; target hits 2% less
4|Vengeance|5|scdm=100|+100% Arcane and Nature crit bonus
4|Improved Starfire|2|dr=2|15% chance to stun
5|Overgrowth|2||Roots hit 2 more targets
5|Nature's Grace|1|haste=5|Crits speed up your casts by 10%
5|Eclipse|3|abc.Wrath=20,ct.Starfire=.25|+20% Wrath crit; Wrath speeds up Starfire
6|Dreamstate|5|mp5p=1|Innervate also restores you
7|Moonkin Form|1|learn|+10% Arcane and Nature damage, huge armor`,
'Feral Combat':`
1|Ferocity|5|rcostall=5|Cat and Bear attacks cost 5 less
1|Furor|5|pullrage=10|Start with Rage or Energy after shifting
2|Feral Swiftness|2|speed=15,dodge=4|+30% Cat speed, +4% dodge
2|Feral Instinct|3|aoe=5|+30% Swipe damage
2|Brutal Impact|2|dr=2|Stuns last 1 sec longer
2|Thick Hide|3|armorlvl=3|+3 armor per level in forms
3|Shredding Attacks|3|rcost.Shred=13,rcost.Lacerate=3|Shred costs 18 less Energy
3|Savage Fury|2|ab.Claw=10,ab.Rake=10,ab.Shred=10,ab.Maul=10|+10% attack damage
3|Feral Charge|1|speed=5|Charge that immobilizes
3|Sharpened Claws|2|crit=6|+6% crit in forms
4|Predatory Strikes|3|aplvl=1.5|Attack Power equal to 150% of level
4|Lacerate|1|learn|Stacking bleed with high threat
4|Predatory Discipline|1||Ferocious Bite keeps your extra Energy
4|Blood Frenzy|2|sealfate=100|Crits add a Combo Point or 5 Rage
5|Leader of the Pack|1|crit=3|+3% crit for the party
5|Natural Instinct|2|cdm=20|+20% melee crit damage
6|Rend and Tear|5|phys=12|+15% damage to bleeding targets
6|Natural Reaction|5|dodge=10|+10% dodge; dodges give 5 Rage
7|Primal Bite|1|learn|100% weapon damage and high threat
7|Shifting Power|1|energy=12|Turns mana into 40 Energy`,
Restoration:`
1|Nature's Focus|5|castkeep=70|70% chance to lose no cast time when hit
1|Heart of the Wild|5|pint=10,fsta=20,fstr=10|+10% Intellect; +20% Stamina in Bear; +10% Strength in Cat
2|Naturalist|5|dmg=10,ct.Healing Touch=.5|+10% damage, Healing Touch 0.5 sec faster
2|Reflection|3|regen=50|50% mana regeneration while casting
2|Natural Shapeshifter|3||Shapeshifts cost 30% less
3|Subtlety|3||30% less threat
3|Gift of Nature|5|heal=10|+10% healing
3|Bloom|1|healspi=30|Heals for 100% of Spirit when Rejuvenation ends
4|Tranquil Spirit|5|healcost=10|Healing Touch costs 10% less
4|Improved Rejuvenation|3|ab.Rejuvenation=15|+15% Rejuvenation
4|Swiftmend|1|heal=5|Instantly heals for a full Rejuvenation
5|Nature's Swiftness|1|heal=3|Next Nature spell is instant
5|Living Spirit|3|pspi=15|+15% Spirit
5|Improved Tranquility|2|heal=1|Tranquility 60% sooner
6|Improved Regrowth|5|heal=6|+50% Regrowth crit
7|Wild Growth|1|heal=10|Heals the whole party over 7 sec`};
G.TREES = {};
for (const c in T) G.TREES[c] = Object.entries(T[c]).map(([n, s]) => ({n, t: s.trim().split('\n').map(l => { const [row, name, max, fx, d] = l.split('|'); return {row:+row, n:name, max:+max, fx, d}; })}));

// Legacy perks: tree|gate|name|ranks|effects at max|description|requires
G.PERKS = `Professions|0|Working Overtime|5|skillup=20|+20% chance to gain profession skill
Professions|0|Bountiful Harvest|5|scarce=100|+100% scarce materials from gathering
Professions|5|Master Chef|5|chef=50|50% chance of an extra cooking result
Professions|5|Bartering|2|barter=10|Vendor goods cost 10% less
Professions|5|Performance Bonus|3|favor=15|15% chance for double Merchant's Favor|Bountiful Harvest
Professions|5|Luremaster|2|lure=50|50% chance of an extra fish
Professions|10|Dedicated Study|1|study=1|Raise your lowest profession by 1 every 23 hours|Bartering
Adventure|0|Well Rested|5|rest=20|Rested XP builds 20% faster and caps 20% higher
Adventure|0|Thrill of Adventure|5|kheal=5|Killing blows restore 5% Health and Mana
Adventure|5|High Alert|2||See stealthed enemies as if 2 levels higher
Adventure|5|Talented|5|talented=5|Talent points start at level 5|Well Rested
Adventure|5|Field Guide|3|campcd=25|Camp cooldown 25% shorter
Adventure|5|Field Medicine|2|bandage=10|Bandages usable 10 sec sooner
Adventure|10|Frequent Flier|1|speed=5|Cheaper, faster flight paths|Field Guide
Resourcefulness|0|Gourmand|3|gourmand=100|Food buffs last twice as long
Resourcefulness|0|The Quick and the Dead|2|ghost=10|10% faster as a ghost
Resourcefulness|0|Reinforce|5|reinforce=40|40% less durability lost on death
Resourcefulness|5|For Great Honor|5|honor=10|+10% Honor
Resourcefulness|5|Permanence|2|camp=100|Camp buffs last twice as long|Gourmand
Resourcefulness|5|Diplomat|5|rep=10|+10% reputation
Resourcefulness|10|Reagent Economy|1|campfree=1|Basic camp features cost no reagents|The Quick and the Dead`.split('\n').map(l => { const [tree, gate, n, max, fx, d, req] = l.split('|'); return {tree, gate:+gate, n, max:+max, fx, d, req}; });
}
