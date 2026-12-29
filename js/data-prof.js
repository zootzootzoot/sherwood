// Professions: gathering nodes, materials, recipes, camp features, crates.
{
const G = globalThis.WI = globalThis.WI || {};
G.PROFS = {Alchemy:'craft', Blacksmithing:'craft', Enchanting:'craft', Engineering:'craft', Leatherworking:'craft', Tailoring:'craft',
  Herbalism:'gather', Mining:'gather', Skinning:'gather', Cooking:'second', 'First Aid':'second', Fishing:'second'};
// tier: name, skill cap, character level needed (gathering / other), skill needed, cost in copper
G.TIERS = [['Apprentice',75,1,5,0,10],['Journeyman',150,10,10,50,500],['Expert',225,20,20,125,5000],['Artisan',300,35,35,200,50000]];

// material: name|vendor value (copper)|group
G.MATS = {};
`Copper Ore|5|ore,Tin Ore|25|ore,Iron Ore|150|ore,Mithril Ore|250|ore,Thorium Ore|250|ore,Dark Iron Ore|500|ore,Silver Ore|75|ore,Truesilver Ore|500|ore
Rough Stone|2|stone,Coarse Stone|15|stone,Heavy Stone|60|stone,Solid Stone|100|stone,Dense Stone|250|stone
Copper Bar|10|bar,Bronze Bar|50|bar,Iron Bar|200|bar,Steel Bar|600|bar,Mithril Bar|400|bar,Thorium Bar|600|bar,Dark Iron Bar|2000|bar,Truesilver Bar|1250|bar
Malachite|15|gem,Shadowgem|75|gem,Moss Agate|250|gem,Citrine|400|gem,Star Ruby|1000|gem,Blue Sapphire|2500|gem,Arcane Crystal|5000|gem
Peacebloom|10|herb,Silverleaf|10|herb,Earthroot|20|herb,Mageroyal|25|herb,Briarthorn|25|herb,Bruiseweed|75|herb,Wild Steelbloom|100|herb,Kingsblood|100|herb,Liferoot|125|herb,Fadeleaf|150|herb,Goldthorn|150|herb,Khadgar's Whisker|175|herb,Firebloom|300|herb,Sungrass|250|herb,Blindweed|400|herb,Gromsblood|250|herb,Golden Sansam|250|herb,Dreamfoil|250|herb,Mountain Silversage|250|herb,Plaguebloom|400|herb,Icecap|500|herb,Black Lotus|12500|herb
Ruined Leather Scraps|7|leather,Light Leather|15|leather,Medium Leather|50|leather,Heavy Leather|150|leather,Thick Leather|300|leather,Rugged Leather|500|leather,Light Hide|50|leather,Medium Hide|125|leather,Heavy Hide|300|leather,Rugged Hide|1000|leather,Black Dragonscale|1500|leather
Linen Cloth|13|cloth,Wool Cloth|33|cloth,Silk Cloth|150|cloth,Mageweave Cloth|250|cloth,Runecloth|400|cloth,Felcloth|2000|cloth
Bolt of Linen Cloth|40|cloth,Bolt of Woolen Cloth|100|cloth,Bolt of Silk Cloth|600|cloth,Bolt of Mageweave|1000|cloth,Bolt of Runecloth|2000|cloth,Mooncloth|4000|cloth
Strange Dust|20|dust,Soul Dust|100|dust,Vision Dust|250|dust,Dream Dust|400|dust,Illusion Dust|800|dust,Lesser Magic Essence|40|dust,Greater Magic Essence|120|dust,Greater Astral Essence|300|dust,Greater Mystic Essence|600|dust,Greater Nether Essence|1200|dust,Greater Eternal Essence|3000|dust,Small Glimmering Shard|200|dust,Small Radiant Shard|800|dust,Large Brilliant Shard|4000|dust,Nexus Crystal|20000|dust
Raw Brilliant Smallfish|1|fish,Raw Longjaw Mud Snapper|5|fish,Raw Bristle Whisker Catfish|10|fish,Oily Blackmouth|20|fish,Firefin Snapper|30|fish,Raw Mithril Head Trout|40|fish,Raw Spotted Yellowtail|80|fish,Raw Nightfin Snapper|100|fish,Stonescale Eel|300|fish,Raw Glossy Mightfish|150|fish
Stringy Wolf Meat|3|meat,Boar Meat|5|meat,Mystery Meat|40|meat,Heavy Kodo Meat|60|meat,Tender Wolf Meat|150|meat,Chunk of Bear Meat|20|meat
Coarse Thread|2|vendor|10,Fine Thread|25|vendor|100,Silken Thread|125|vendor|500,Rune Thread|1250|vendor|5000,Weak Flux|5|vendor|20,Strong Flux|50|vendor|200,Coal|125|vendor|500,Empty Vial|1|vendor|4,Leaded Vial|10|vendor|40,Crystal Vial|100|vendor|400,Mild Spices|2|vendor|10,Hot Spices|10|vendor|40,Soothing Spices|40|vendor|160,Simple Wood|1|vendor|4,Star Wood|20|vendor|80,Thick Logs|60|vendor|240,Copper Rod|5|vendor|100,Shiny Bauble|12|vendor|50,Nightcrawlers|25|vendor|100,Aquadynamic Fish Attractor|250|vendor|1000,Salt|12|vendor|50
Rough Blasting Powder|4|part,Coarse Blasting Powder|30|part,Heavy Blasting Powder|150|part,Handful of Copper Bolts|10|part,Bronze Tube|100|part,Gyrochronatom|300|part,Mithril Casing|1000|part,Thorium Widget|1500|part`
 .split('\n').join(',').split(',').forEach(x => { const [n, v, g, buy] = x.split('|'); G.MATS[n] = {n, v:+v, g, buy:+buy || 0}; });

// Nodes: profession|name|skill|character level suggested|yields "item*min-max@chance"
G.NODES = `Mining|Copper Vein|1|5|Copper Ore*1-3,Rough Stone*1-2@60,Malachite*1-1@6
Mining|Tin Vein|65|15|Tin Ore*1-3,Coarse Stone*1-2@60,Shadowgem*1-1@7,Moss Agate*1-1@3
Mining|Silver Vein|75|18|Silver Ore*1-2,Coarse Stone*1-1@40,Shadowgem*1-1@10
Mining|Iron Deposit|125|27|Iron Ore*1-3,Heavy Stone*1-2@60,Citrine*1-1@5
Mining|Mithril Deposit|175|42|Mithril Ore*1-3,Solid Stone*1-2@60,Citrine*1-1@4,Star Ruby*1-1@4
Mining|Truesilver Deposit|230|44|Truesilver Ore*1-2,Solid Stone*1-2@60,Star Ruby*1-1@6
Mining|Small Thorium Vein|245|48|Thorium Ore*1-2,Dense Stone*1-2@60,Star Ruby*1-1@4,Blue Sapphire*1-1@3
Mining|Rich Thorium Vein|275|55|Thorium Ore*2-4,Dense Stone*1-3@70,Blue Sapphire*1-1@4,Arcane Crystal*1-1@4
Mining|Dark Iron Deposit|230|52|Dark Iron Ore*1-3,Dense Stone*1-1@40
Herbalism|Peacebloom and Silverleaf|1|3|Peacebloom*1-2,Silverleaf*1-2@60
Herbalism|Earthroot|15|6|Earthroot*1-3,Peacebloom*1-1@20
Herbalism|Mageroyal|50|10|Mageroyal*1-3
Herbalism|Briarthorn|70|12|Briarthorn*1-3,Mageroyal*1-1@20
Herbalism|Bruiseweed|100|18|Bruiseweed*1-3
Herbalism|Wild Steelbloom|115|22|Wild Steelbloom*1-3
Herbalism|Kingsblood and Liferoot|125|25|Kingsblood*1-2,Liferoot*1-2@60
Herbalism|Fadeleaf|160|30|Fadeleaf*1-3
Herbalism|Goldthorn and Khadgar's Whisker|170|34|Goldthorn*1-2,Khadgar's Whisker*1-2@60
Herbalism|Firebloom|205|42|Firebloom*1-3
Herbalism|Sungrass|230|46|Sungrass*1-3
Herbalism|Blindweed and Gromsblood|235|48|Blindweed*1-2,Gromsblood*1-2@60
Herbalism|Golden Sansam|260|50|Golden Sansam*1-3
Herbalism|Dreamfoil|270|52|Dreamfoil*1-3
Herbalism|Mountain Silversage|280|54|Mountain Silversage*1-3
Herbalism|Plaguebloom and Icecap|285|56|Plaguebloom*1-2,Icecap*1-2@50,Black Lotus*1-1@.5
Skinning|Starting-zone beasts|1|5|Ruined Leather Scraps*1-2@50,Light Leather*1-2,Light Hide*1-1@7
Skinning|Barrens and Westfall beasts|75|15|Light Leather*1-1@50,Medium Leather*1-2,Medium Hide*1-1@6
Skinning|Hillsbrad and Ashenvale beasts|125|25|Medium Leather*1-1@50,Heavy Leather*1-2,Heavy Hide*1-1@5
Skinning|Stranglethorn beasts|185|37|Heavy Leather*1-1@50,Thick Leather*1-2,Heavy Hide*1-1@6
Skinning|Un'Goro and Winterspring beasts|250|52|Thick Leather*1-1@40,Rugged Leather*1-2,Rugged Hide*1-1@4
Skinning|Black dragonkin|290|58|Rugged Leather*1-2,Black Dragonscale*1-1@25
Fishing|Starting-zone ponds|1|3|Raw Brilliant Smallfish*1-1
Fishing|Loch and river|50|10|Raw Longjaw Mud Snapper*1-1@80,Oily Blackmouth*1-1@25
Fishing|Hillsbrad coast|125|22|Raw Bristle Whisker Catfish*1-1@70,Oily Blackmouth*1-1@25,Firefin Snapper*1-1@25
Fishing|Stranglethorn coast|175|35|Raw Mithril Head Trout*1-1@75,Firefin Snapper*1-1@30
Fishing|Tanaris coast|225|45|Raw Spotted Yellowtail*1-1@75,Stonescale Eel*1-1@10
Fishing|Azshara and Winterspring|275|54|Raw Nightfin Snapper*1-1@60,Raw Glossy Mightfish*1-1@30,Stonescale Eel*1-1@20`
 .split('\n').map(l => { const [p, n, s, lv, y] = l.split('|'); return {p, n, s:+s, lv:+lv, y:y.split(',').map(x => { const m = x.match(/^(.+)\*(\d+)-(\d+)(?:@([\d.]+))?$/); return {n:m[1], a:+m[2], b:+m[3], c:m[4] ? +m[4] : 100}; })}; });

// Recipes: skill|output|qty|reagents|effect. Effects:
//  (none) material; gear=slot:profile:ilvl:quality; food/elixir/flask=fx;minutes; potion=hp/mp:amount; bandage=total heal;
//  ench=slot:fx; camp=tier:fx;note; bag=slots; favor=price in Merchant's Favor (sold by the trade camps)
const R = {
Alchemy:`1|Elixir of Lion's Strength|1|Earthroot*1,Silverleaf*1,Empty Vial*1|elixir=str:4;60
15|Elixir of Minor Defense|1|Silverleaf*2,Empty Vial*1|elixir=armor:50;60
25|Minor Mana Potion|1|Mageroyal*1,Silverleaf*1,Empty Vial*1|potion=mp:160
50|Elixir of Minor Agility|1|Silverleaf*1,Mageroyal*1,Empty Vial*1|elixir=agi:4;60
90|Elixir of Wisdom|1|Mageroyal*1,Briarthorn*2,Empty Vial*1|elixir=int:6;60
110|Healing Potion|1|Bruiseweed*1,Briarthorn*1,Leaded Vial*1|potion=hp:320
125|Elixir of Ogre's Strength|1|Earthroot*1,Kingsblood*1,Leaded Vial*1|elixir=str:8;60
140|Elixir of Agility|1|Bruiseweed*1,Goldthorn*1,Leaded Vial*1|elixir=agi:15;60
160|Mana Potion|1|Mageroyal*1,Kingsblood*1,Leaded Vial*1|potion=mp:520
175|Arcane Elixir|1|Wild Steelbloom*1,Goldthorn*1,Crystal Vial*1|elixir=sp:20;30
185|Elixir of Greater Agility|1|Sungrass*1,Goldthorn*1,Crystal Vial*1|elixir=agi:25;60
205|Greater Healing Potion|1|Liferoot*1,Kingsblood*1,Leaded Vial*1|potion=hp:520
235|Elixir of Giants|1|Sungrass*1,Gromsblood*1,Crystal Vial*1|elixir=str:25;60
250|Greater Arcane Elixir|1|Dreamfoil*3,Mountain Silversage*1,Crystal Vial*1|elixir=sp:35;60
275|Major Healing Potion|1|Golden Sansam*2,Mountain Silversage*1,Crystal Vial*1|potion=hp:1400
280|Elixir of the Mongoose|1|Mountain Silversage*2,Plaguebloom*2,Crystal Vial*1|elixir=agi:25,crit:2;60
295|Major Mana Potion|1|Dreamfoil*3,Icecap*2,Crystal Vial*1|potion=mp:1800
300|Flask of the Titans|1|Gromsblood*30,Stonescale Eel*10,Black Lotus*1,Crystal Vial*1|flask=flathp:1200;120
300|Flask of Supreme Power|1|Dreamfoil*30,Mountain Silversage*10,Black Lotus*1,Crystal Vial*1|flask=sp:150;120
300|Elixir of the Grizzly|1|Gromsblood*2,Plaguebloom*2,Crystal Vial*1|elixir=str:25,crit:2;30;favor=240
20|Mana Well|1|Peacebloom*3,Silverleaf*3,Empty Vial*1|camp=1:mp5;MP5 up to 29
140|Fermenter|1|Bruiseweed*2,Liferoot*2,Leaded Vial*2|camp=2:elixir;Elixirs last 50% longer`,
Blacksmithing:`1|Copper Bracers|1|Copper Bar*2|gear=wr:mT:5:2
20|Copper Chain Vest|1|Copper Bar*8,Rough Stone*2|gear=ch:mST:9:2
35|Copper Claymore|1|Copper Bar*10,Weak Flux*2,Rough Stone*1|gear=S:S:11:2
65|Rough Bronze Leggings|1|Bronze Bar*6|gear=le:mST:18:2
100|Bronze Greatsword|1|Bronze Bar*12,Strong Flux*2|gear=S:ST:22:2
110|Silvered Bronze Breastplate|1|Bronze Bar*10,Silver Ore*2,Moss Agate*1|gear=ch:mST:26:3
125|Green Iron Leggings|1|Iron Bar*8,Coarse Stone*2|gear=le:mST:31:2
145|Hardened Iron Shortsword|1|Iron Bar*6,Heavy Stone*1|gear=s:SA:32:2
170|Golden Scale Coif|1|Steel Bar*6,Citrine*2|gear=he:mST:38:3
190|Steel Breastplate|1|Steel Bar*16|gear=ch:mSTD:40:2
205|Heavy Mithril Gauntlet|1|Mithril Bar*6,Mageweave Cloth*4|gear=ha:pST:41:2
215|Heavy Mithril Breastplate|1|Mithril Bar*16|gear=ch:pST:46:2
230|Mithril Shield Spike|1|Mithril Bar*4,Truesilver Bar*2,Solid Stone*4|ench=sd:thorn=20
245|Dazzling Mithril Rapier|1|Mithril Bar*14,Truesilver Bar*1,Solid Stone*2|gear=s:AT:48:3
250|Thorium Armor|1|Thorium Bar*16,Blue Sapphire*1|gear=ch:pST:50:2
275|Imperial Plate Shoulders|1|Thorium Bar*12|gear=sh:pSTX:57:3
295|Imperial Plate Chest|1|Thorium Bar*20|gear=ch:pSTX:60:3
300|Lionheart Helm|1|Thorium Bar*80,Arcane Crystal*10,Blue Sapphire*4|gear=he:pSCX:63:4
300|Arcanite Reaver|1|Arcane Crystal*20,Thorium Bar*20,Dense Stone*4|gear=A:STK:63:4
300|Dark Iron Plate|1|Dark Iron Bar*20,Arcane Crystal*2|gear=ch:pTD:66:4;favor=120
20|Sharpening Wheel|1|Copper Bar*4,Rough Stone*4|camp=1:str;Strength up to 34
140|Camp Anvil|1|Bronze Bar*6,Coarse Stone*4|camp=2:repair;Gear loses no durability`,
Enchanting:`1|Scroll of Minor Health|1|Strange Dust*1|ench=ch:hpflat=5
20|Scroll of Minor Strength|1|Strange Dust*2|ench=wr:str=1
50|Scroll of Minor Agility|1|Strange Dust*2,Lesser Magic Essence*1|ench=ba:agi=1
70|Lesser Magic Wand|1|Copper Rod*1,Lesser Magic Essence*1,Simple Wood*1|gear=wa2:I:15:2
100|Scroll of Minor Beastslayer|1|Strange Dust*4,Greater Magic Essence*2|ench=wp:wdmg=2
120|Scroll of Lesser Stamina|1|Soul Dust*2|ench=wr:sta=3
145|Scroll of Lesser Impact|1|Soul Dust*4,Small Glimmering Shard*1|ench=wp:wdmg=3
165|Scroll of Lesser Agility|1|Soul Dust*2,Greater Astral Essence*1|ench=fe:agi=3
185|Scroll of Strength|1|Vision Dust*2|ench=wr:str=5
200|Scroll of Intellect|1|Vision Dust*2,Greater Mystic Essence*1|ench=wr:int=5
225|Scroll of Agility|1|Vision Dust*4,Greater Mystic Essence*1|ench=ha:agi=5
245|Scroll of Greater Impact|1|Dream Dust*4,Small Radiant Shard*2|ench=wp:wdmg=7
265|Scroll of Greater Strength|1|Dream Dust*4,Greater Nether Essence*2|ench=ha:str=7
275|Scroll of Greater Stats|1|Illusion Dust*10,Greater Eternal Essence*4,Large Brilliant Shard*4|ench=ch:str=4,agi=4,sta=4,int=4,spi=4
290|Scroll of Fiery Weapon|1|Small Radiant Shard*4,Dream Dust*6|ench=wp:onhit.Fire=8
300|Scroll of Crusader|1|Large Brilliant Shard*4,Illusion Dust*10,Greater Eternal Essence*4|ench=wp:str=40;favor=240
300|Scroll of Spell Power|1|Large Brilliant Shard*4,Greater Eternal Essence*12,Nexus Crystal*1|ench=wp:sp=30;favor=240
20|Enchanted Lute|1|Simple Wood*2,Strange Dust*3|camp=1:stats;All attributes and armor
140|Arcane Salvager|1|Soul Dust*4,Small Glimmering Shard*1|camp=2:salvage;Better disenchanting`,
Engineering:`1|Rough Blasting Powder|1|Rough Stone*1|
30|Handful of Copper Bolts|1|Copper Bar*1|
50|Rough Boomstick|1|Copper Bar*4,Handful of Copper Bolts*2,Simple Wood*1|gear=gu:A:12:2
60|Crude Scope|1|Copper Bar*1,Malachite*1,Handful of Copper Bolts*1|ench=rg:wdmg=1
75|Coarse Blasting Powder|1|Coarse Stone*1|
100|Bronze Tube|1|Bronze Bar*2,Weak Flux*1|
105|Flying Tiger Goggles|1|Light Leather*6,Shadowgem*2|gear=he:cTP:20:2
125|Heavy Blasting Powder|1|Heavy Stone*1|
130|Moonsight Rifle|1|Bronze Tube*3,Moss Agate*3,Star Wood*1|gear=gu:AT:29:3
150|Accurate Scope|1|Bronze Tube*1,Citrine*1|ench=rg:wdmg=3
170|Gyrochronatom|1|Iron Bar*1,Heavy Blasting Powder*1|
185|Gnomish Goggles|1|Heavy Leather*6,Gyrochronatom*2,Citrine*2|gear=he:cITP:37:3
205|Rose Colored Goggles|1|Heavy Leather*6,Star Ruby*2|gear=he:lIP:42:2
215|Mithril Casing|1|Mithril Bar*3|
240|Mithril Heavy-bore Rifle|1|Mithril Casing*1,Thick Leather*2,Truesilver Bar*1|gear=gu:AK:45:3
260|Thorium Widget|1|Thorium Bar*3,Runecloth*1|
285|Spellpower Goggles Xtreme Plus|1|Thorium Widget*4,Star Ruby*4,Rugged Leather*4|gear=he:cIW:56:3
300|Sniper Scope|1|Thorium Widget*4,Star Ruby*2,Truesilver Bar*4|ench=rg:wdmg=7
300|Gnomish Poultryizer|1|Thorium Widget*6,Arcane Crystal*2|gear=tr:TA:60:3;favor=360
20|Reagent Bot|1|Copper Bar*4,Rough Blasting Powder*2|camp=1:bot;Crafting is 10% faster
140|Repair Bot|1|Bronze Tube*1,Bronze Bar*4|camp=2:repair;Gear loses no durability`,
Leatherworking:`1|Handstitched Leather Vest|1|Light Leather*3,Coarse Thread*1|gear=ch:lA:6:2
30|Handstitched Leather Belt|1|Light Leather*4,Coarse Thread*1|gear=wa:lAT:10:2
60|Embossed Leather Pants|1|Light Leather*6,Coarse Thread*2|gear=le:lAT:14:2
85|Fine Leather Tunic|1|Light Leather*8,Light Hide*2,Fine Thread*1|gear=ch:lAT:18:2
100|Brawler's Leather Hood|1|Medium Leather*8,Medium Hide*1,Fine Thread*2|gear=he:lSAT:24:3;favor=30
120|Dark Leather Belt|1|Medium Leather*6,Medium Hide*1,Fine Thread*2|gear=wa:lAT:27:2
145|Hillman's Leather Gloves|1|Medium Leather*14,Fine Thread*4|gear=ha:lAK:30:2
170|Barbaric Shoulders|1|Heavy Leather*8,Fine Thread*2|gear=sh:lSAT:37:2
190|Barbaric Bracers|1|Heavy Leather*8,Heavy Hide*2,Silken Thread*2|gear=wr:lSAT:41:3
205|Nightscape Headband|1|Thick Leather*5,Silken Thread*2|gear=he:lAT:43:2
230|Tough Scorpid Breastplate|1|Thick Leather*12,Silken Thread*4|gear=ch:mAP:46:3
255|Wicked Leather Gauntlets|1|Rugged Leather*8,Rune Thread*1|gear=ha:lAK:54:2
275|Black Dragonscale Shoulders|1|Rugged Leather*20,Black Dragonscale*10,Rune Thread*1|gear=sh:mAKT:60:3
290|Devilsaur Gauntlets|1|Rugged Leather*30,Rugged Hide*4,Rune Thread*1|gear=ha:lKTC:60:3
300|Devilsaur Leggings|1|Rugged Leather*40,Rugged Hide*6,Rune Thread*1|gear=le:lKTCX:60:3
300|Onyxia Scale Cloak|1|Rugged Leather*10,Black Dragonscale*12,Rune Thread*2|gear=ba:TAD:66:4;favor=90
20|Camp Tent|1|Light Leather*4,Coarse Thread*2|camp=1:rest;Rested up to 5% of a level
125|Tanning Rack|1|Medium Leather*6,Star Wood*1|camp=2:tan;Skinning yields more`,
Tailoring:`1|Bolt of Linen Cloth|1|Linen Cloth*2|
10|Linen Robe|1|Bolt of Linen Cloth*3,Coarse Thread*2|gear=ch:cI:8:2
45|Linen Bag|1|Bolt of Linen Cloth*3,Coarse Thread*3|bag=6
70|Reinforced Linen Cape|1|Bolt of Linen Cloth*2,Coarse Thread*3|gear=ba:IT:13:2
75|Bolt of Woolen Cloth|1|Wool Cloth*3|
80|Woolen Bag|1|Bolt of Woolen Cloth*3,Fine Thread*1|bag=8
110|Pearl-clasped Cloak|1|Bolt of Woolen Cloth*3,Fine Thread*2,Shadowgem*1|gear=ba:IPT:21:2
125|Bolt of Silk Cloth|1|Silk Cloth*4|
130|Azure Silk Vest|1|Bolt of Silk Cloth*5,Fine Thread*4|gear=ch:cIPW:30:2
150|Small Silk Pack|1|Bolt of Silk Cloth*3,Heavy Leather*2,Fine Thread*3|bag=10
170|Crimson Silk Belt|1|Bolt of Silk Cloth*4,Fine Thread*2|gear=wa:cIPT:36:2
175|Bolt of Mageweave|1|Mageweave Cloth*5|
205|Black Mageweave Vest|1|Bolt of Mageweave*2,Silken Thread*3|gear=ch:cIPT:41:2
225|Mageweave Bag|1|Bolt of Mageweave*4,Silken Thread*2|bag=12
235|Dreamweave Gloves|1|Bolt of Mageweave*4,Wild Steelbloom*4,Silken Thread*2|gear=ha:cIPW:46:3
250|Bolt of Runecloth|1|Runecloth*5|
260|Runecloth Bag|1|Bolt of Runecloth*5,Rugged Leather*2,Rune Thread*1|bag=14
275|Runecloth Robe|1|Bolt of Runecloth*5,Greater Eternal Essence*1,Rune Thread*1|gear=ch:cIPW:53:2
285|Mooncloth|1|Felcloth*2|
300|Robe of the Archmage|1|Bolt of Runecloth*12,Arcane Crystal*6,Greater Eternal Essence*10,Rune Thread*2|gear=ch:cIWCR:63:4
300|Mooncloth Bag|1|Bolt of Runecloth*4,Mooncloth*1,Rune Thread*1|bag=16
300|Bloodvine Vest|1|Mooncloth*3,Bolt of Runecloth*4,Rune Thread*2|gear=ch:cIWX:65:4;favor=90
20|Faction Banner|1|Bolt of Linen Cloth*2,Coarse Thread*2|camp=1:spi;Spirit up to 40
140|Spinning Wheel|1|Bolt of Woolen Cloth*4,Star Wood*2|camp=2:cloth;More cloth from humanoids`,
Cooking:`1|Charred Wolf Meat|1|Stringy Wolf Meat*1|food=sta:2,spi:2;15
1|Roasted Boar Meat|1|Boar Meat*1|food=sta:2,spi:2;15
20|Smoked Bear Meat|1|Chunk of Bear Meat*1|food=sta:4,spi:4;15
50|Longjaw Mud Snapper|1|Raw Longjaw Mud Snapper*1|food=sta:4,spi:4;15
90|Bristle Whisker Catfish|1|Raw Bristle Whisker Catfish*1|food=sta:6,spi:6;15
125|Heavy Kodo Stew|1|Heavy Kodo Meat*2,Soothing Spices*1|food=sta:8,spi:8;15
175|Mithril Head Trout|1|Raw Mithril Head Trout*1|food=sta:10,spi:10;15
200|Tender Wolf Steak|1|Tender Wolf Meat*1,Soothing Spices*1|food=sta:12,spi:12;15
225|Spotted Yellowtail|1|Raw Spotted Yellowtail*1|food=sta:14,spi:14;15
275|Nightfin Soup|1|Raw Nightfin Snapper*1,Soothing Spices*1|food=mp5:8,sta:6;15
290|Smoked Desert Dumplings|1|Tender Wolf Meat*2,Soothing Spices*1|food=str:20,sta:6;15
300|Grilled Squid|1|Raw Glossy Mightfish*2,Soothing Spices*1|food=agi:10,sta:10;15;favor=60
1|Basic Campfire Kit|1|Simple Wood*1|fire=3
90|Journeyman Campfire Kit|1|Star Wood*1|fire=5
200|Expert Campfire Kit|1|Thick Logs*1|fire=10`,
'First Aid':`1|Linen Bandage|1|Linen Cloth*1|bandage=66
20|Minor Healing Potion|1|Peacebloom*1,Silverleaf*1,Empty Vial*1|potion=hp:80
40|Heavy Linen Bandage|1|Linen Cloth*2|bandage=114
80|Wool Bandage|1|Wool Cloth*1|bandage=161
115|Heavy Wool Bandage|1|Wool Cloth*2|bandage=301
150|Silk Bandage|1|Silk Cloth*1|bandage=400
180|Heavy Silk Bandage|1|Silk Cloth*2|bandage=640
210|Mageweave Bandage|1|Mageweave Cloth*1|bandage=800
240|Heavy Mageweave Bandage|1|Mageweave Cloth*2|bandage=1104
260|Runecloth Bandage|1|Runecloth*1|bandage=1360
290|Heavy Runecloth Bandage|1|Runecloth*2|bandage=2000
20|First Aid Kit|1|Linen Cloth*4|camp=1:sta;Stamina up to 45`,
Mining:`1|Copper Bar|1|Copper Ore*1|
65|Bronze Bar|2|Copper Bar*1,Tin Ore*1|
125|Iron Bar|1|Iron Ore*1|
165|Steel Bar|1|Iron Bar*1,Coal*1|
175|Mithril Bar|1|Mithril Ore*1|
230|Dark Iron Bar|1|Dark Iron Ore*8|
230|Truesilver Bar|1|Truesilver Ore*1|
250|Thorium Bar|1|Thorium Ore*1|
20|Lodestone|1|Rough Stone*4,Copper Bar*2|camp=1:ap;Attack Power up to 90`,
Herbalism:`20|Incense Candle|1|Peacebloom*3,Silverleaf*3|camp=1:int;Intellect up to 25`,
Skinning:`20|Camp Chair|1|Light Leather*3,Simple Wood*2|camp=1:crit;+2% critical strike`,
Fishing:`20|Fish Bowl|1|Raw Brilliant Smallfish*4,Empty Vial*2|camp=1:kings;+8% all attributes`};
G.RECIPES = [];
G.CONS = {};   // consumables, camp objects, bags and scrolls by name
G.LOOT = G.LOOT || {};
const fxs = s => Object.fromEntries(s.split(',').map(x => { const [k, v] = x.split(/[:=]/); return [k, +v]; }));
for (const p in R) for (const l of R[p].split('\n')) {
  let [sk, n, q, re, eff = ''] = l.split('|');
  let favor = 0; eff = eff.replace(/;favor=(\d+)/, (_, f) => (favor = +f, ''));
  const r = {id:G.RECIPES.length, p, sk:+sk, n, q:+q, re:re.split(',').map(x => { const [n, c] = x.split('*'); return {n, c:+c}; }), favor};
  const i = eff.indexOf('='), kind = i < 0 ? '' : eff.slice(0, i), val = eff.slice(i + 1);
  if (kind === 'gear') { const [slot, prof, il, ql] = val.split(':'); G.LOOT[n] = {n, slot, prof, il:+il, q:+ql, src:p, boe:1}; r.gear = 1; }
  else if (kind) {
    const c = G.CONS[n] = {n, kind, sk:+sk};
    if (/food|elixir|flask/.test(kind)) { const [f, m] = val.split(';'); c.fx = fxs(f); c.min = +m; }
    if (kind === 'potion') { const [t, a] = val.split(':'); c.t = t; c.amt = +a; }
    if (kind === 'bandage') c.amt = +val;
    if (kind === 'bag') c.slots = +val;
    if (kind === 'fire') c.slots = +val;
    if (kind === 'ench') { const j = val.indexOf(':'); c.slot = val.slice(0, j); c.fx = fxs(val.slice(j + 1)); }
    if (kind === 'camp') { const [a, note] = val.split(';'); const [t, b] = a.split(':'); c.tier = +t; c.buff = b; c.note = note; c.p = p; }
    c.v = Math.round(5 + (+sk) ** 1.6 / 2);
    r.kind = kind;
  }
  G.RECIPES.push(r);
}
// Vendors pay less for a consumable than for what went into it, so crafting for vendors never prints money
for (const r of G.RECIPES) if (G.CONS[r.n]) G.CONS[r.n].v = Math.max(1, Math.floor(r.re.reduce((a, x) => a + (G.MATS[x.n] || G.CONS[x.n] || {v:0}).v * x.c, 0) * .8 / r.q));
// Camp buffs scale with the character's level at the camp: [level 1-60 value]
G.CAMPFX = {mp5:l => ({mp5:Math.round(6 + l * .38)}), str:l => ({str:Math.round(2 + l * .53)}), stats:l => ({armor:Math.round(20 + l * 4.8), str:Math.ceil(l * .21), agi:Math.ceil(l * .21), sta:Math.ceil(l * .21), int:Math.ceil(l * .21), spi:Math.ceil(l * .21)}),
  int:l => ({int:Math.round(1 + l * .4)}), spi:l => ({spi:Math.round(2 + l * .63)}), sta:l => ({sta:Math.round(2 + l * .72)}), ap:l => ({ap:Math.round(10 + l * 1.33)}), crit:() => ({crit:2, scrit:2}), kings:() => ({pstr:8, pagi:8, psta:8, pint:8, pspi:8}),
  rest:() => ({}), elixir:() => ({}), repair:() => ({}), salvage:() => ({}), bot:() => ({craftspd:10}), tan:() => ({}), cloth:() => ({})};

// Waylaid Crates: rank|level|reputation|copper|favor (Favor per crate is not published; ours)
G.CRATES = [['Apprentice',10,100,5000,4],['Journeyman',10,175,10000,6],['Expert',20,225,25000,9],['Artisan',35,300,60000,14]];
G.CRATE_ASKS = [
  ['Copper Bar*20','Peacebloom*20','Silverleaf*20','Light Leather*15','Bolt of Linen Cloth*10','Linen Bandage*15','Raw Brilliant Smallfish*15'],
  ['Bronze Bar*20','Briarthorn*20','Mageroyal*20','Medium Leather*18','Bolt of Woolen Cloth*8','Healing Potion*5','Strange Dust*15'],
  ['Iron Bar*20','Kingsblood*20','Goldthorn*20','Heavy Leather*20','Bolt of Silk Cloth*8','Heavy Silk Bandage*15','Soul Dust*12'],
  ['Mithril Bar*20','Thorium Bar*16','Sungrass*20','Dreamfoil*16','Thick Leather*24','Rugged Leather*20','Bolt of Mageweave*8','Bolt of Runecloth*6','Illusion Dust*8']];
G.REPS = [['Neutral',0],['Friendly',3000],['Honored',9000],['Revered',21000],['Exalted',42000]];
}
