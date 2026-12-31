// The ability buttons in a fight: their pictures, where they sit, the words that describe them, and the screen where you assign them.
// It knows nothing about any one class. Everything comes from the rules in combat.js and the names file, so new abilities appear by themselves.
(() => {
  const A = Combat.A, N = CombatNames, T = WI.t, $ = id => document.getElementById(id), COUNT = 12;
  const G = { // pictures, drawn on a 24 by 24 grid
    sword: 'M20.5 2 22 3.5 10.5 15l1.7 1.7-1.4 1.4-2.2-2.200L4.5 20 3 21.5 2.5 21 4 19.500l4.1-4.100L5.9 13.200l1.4-1.400L9 13.500Z',
    axe: 'M5 21 13.5 9 11 6.500C13 3 17 1.5 21.5 2.500 22.5 7 21 11 17.500 13L15 10.500 7 22.500Z',
    claws: 'M4 3c3 5 4 10 3 18C3 15 2.500 9 4 3Zm7-1c3 6 4 12 3 20-4-6-5-13-3-20Zm7 1c3 5 3.500 10 2.500 17-3.500-5-4.500-11-2.500-17Z',
    crack: 'M12 2c2.800 1.600 5.800 2.200 9 2-.2 8.500-2.600 14.500-9 18l1.500-7-3-2L13 7l-2.500-1.500ZM10 3.200 8.500 6l2.500 1.800L8.700 13l2.900 2.200L10.500 21C5.500 17.200 3.200 11.800 3 4c2.600.1 4.900-.1 7-.8Z',
    cut: 'M3 14 20 4l1.500 2L6 17.500ZM8 19l9-4 .8 2L9 21Z',
    turn: 'M12 3a9 9 0 0 1 8.700 6.600l-2.800.8A6 6 0 0 0 7.500 8l2.500 2.500H2.500V3L5.300 5.800A9 9 0 0 1 12 3Zm0 18a9 9 0 0 1-8.700-6.600l2.800-.8A6 6 0 0 0 16.500 16L14 13.500h7.500V21l-2.800-2.800A9 9 0 0 1 12 21Z',
    skull: 'M12 2a8 8 0 0 0-8 8c0 3 1.500 5.200 3.500 6.500V21h9v-4.500C18.500 15.200 20 13 20 10a8 8 0 0 0-8-8ZM8.800 13a2 2 0 1 1 0-4 2 2 0 0 1 0 4Zm6.400 0a2 2 0 1 1 0-4 2 2 0 0 1 0 4ZM12 13l1.200 2.500h-2.400Z',
    rush: 'M2 7h9l-2.500-3H12l7 8-7 8H8.500L11 17H4.500l2-3H2l2-2-2-2h4.500Z',
    shove: 'M10 2c2.500 1.500 5 2 8 1.800C17.800 11.500 15.500 17 10 20 4.500 17 2.200 11.500 2 3.800 5 4 7.500 3.500 10 2Zm9.500 7 3-1.500-.500 3ZM18.500 14l3.500 1-2.500 1.500ZM16.500 18l2 3-3-1.500Z',
    shield: 'M12 2c2.8 1.6 5.8 2.2 9 2-.2 8.5-2.6 14.5-9 18C5.6 18.5 3.2 12.5 3 4c3.2.2 6.2-.4 9-2Zm0 3v13.400c3.7-2.7 5.6-6.5 6.1-12C16 6.3 13.9 5.9 12 5Z',
    dagger: 'M12 1.500 14.500 7v7.500h3.500V17h-4.500v5h-3v-5H6v-2.500h3.500V7Z', twin: 'M3 2l7 6.500 2 5 2-5L21 2l-4.500 10-3 3.500 3 3-1.500 1.500-3-2.800-3 2.800L7.500 18.500l3-3-3-3.500Z',
    boot: 'M8 2h8v10.500l5 3c1 .7 1.500 1.800 1.500 3.500H8Zm-6 3h4v2H2Zm1.500 5H6v2H3.500ZM2 15h4v2H2Z',
    fist: 'M5 9V6.500a1.700 1.700 0 0 1 3.400 0V5a1.700 1.700 0 0 1 3.500 0 1.700 1.700 0 0 1 3.500 .5A1.700 1.700 0 0 1 19 7v7c0 3-1.500 4.500-2.500 5.500V22H8v-2.500C5.500 17.500 4 15 4 12.500 4 11 5.500 10 7 10.500l3.500 1V13L8 12.500c1 2 3 2.800 5 2.500v-4H5Z',
    blur: 'M9 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6Zm-4 8h8l1 6h-2l-.5 5H7l-.5-5H4.500Zm10-7.500a3 3 0 0 1 0 5.500l1.500 2 1 7H16l-.4 4h2l.6-4h1.600l-1-7.500-1.600-1.700a3.500 3.500 0 0 0-2.200-5.300Z',
    hood: 'M12 2c5 2 8 7 8 13 0 3-1 5-2.500 7h-11C5 20 4 18 4 15 4 9 7 4 12 2Zm0 5c-2.800 1.800-4.300 4.500-4.300 8 0 1.600.4 3 1.300 4.200 2-1 4-1 6 0 .9-1.200 1.300-2.600 1.300-4.200 0-3.500-1.500-6.200-4.300-8Zm-2.500 6.500 2 1.300-2 .7Zm5 0v2l-2-.7Z',
    flake: 'M11 1.500h2v4l2.500-1.700 1.100 1.700L13 8v2.300l2-1.200.3-4.200 2 .1-.2 3 3.500-2 1 1.700-3.500 2 2.700 1.400-.9 1.800-3.900-2L14 12l2 1.100 3.900-2 .9 1.800-2.700 1.400 3.500 2-1 1.700-3.500-2 .2 3-2 .1-.3-4.200-2-1.200V16l3.600 2.500-1.100 1.700L13 18.500v4h-2v-4l-2.500 1.700-1.100-1.700L11 16v-2.300l-2 1.200-.3 4.200-2-.1.2-3-3.500 2-1-1.700 3.500-2-2.700-1.400.9-1.800 3.900 2L10 12l-2-1.100-3.900 2-.9-1.800 2.700-1.400-3.500-2 1-1.700 3.500 2-.2-3 2-.1.300 4.200 2 1.200V8L7.400 5.500l1.100-1.700L11 5.500Z',
    shard: 'M21.500 2.500 16 14l-5-1-1-5ZM8.500 9.500l1 5 5 1-3 3-4-2-1.500-3.500ZM5 15.500 8.500 19 3 21.500Z',
    flame: 'M12 1.500c1 4.500 6.500 7 6.500 13a6.500 6.500 0 0 1-13 0c0-2.700 1.400-4.300 2.700-6 .4 1.700 1 2.500 2.100 3C9.800 8 10.500 4.500 12 1.500Zm.3 11c-1 1.500-2.300 2.300-2.300 4.200a2.200 2.200 0 0 0 4.400 0c0-1.700-1.300-2.500-2.100-4.200Z',
    comet: 'M22 2 13.500 8.800a6.500 6.500 0 1 0 2 2ZM9 11a4 4 0 1 1 0 8 4 4 0 0 1 0-8Zm5-8-4.500 4 1 .4ZM21 10l-4 4.500-.5-1Z',
    ring: 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm0 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm0 3 1.200 2.800L16 12l-2.800 1.200L12 16l-1.200-2.800L8 12l2.800-1.200Z',
    hush: 'M4 9v6h4l5 4V5L8 9Zm11.500.2 1.300-1.200L19 10.200 21.200 8l1.300 1.200L20.300 11.500l2.200 2.300-1.300 1.200L19 12.800 16.800 15l-1.300-1.200 2.200-2.300Z',
    arrow: 'M22 2l-2 8-2.200-2.200L7.500 18l.3 2.700L5 22.500l-.8-2.700L1.500 19l1.800-2.800 2.700.3L16.200 6.200 14 4Z', arrows: 'M22 6l-5 4V7.500H3v-3h14V2ZM22 18l-5 4v-2.500H3v-3h14V14ZM13 12l-3 2.500V13H3v-2h7V9.500Z',
    snake: 'M7 3h7a5 5 0 0 1 0 10h-3a2 2 0 0 0 0 4h9l2 2.500-2 2.500h-9a6.500 6.500 0 0 1 0-9.500h3a1.500 1.500 0 0 0 0-6H8.500C6 7.500 4 6.500 2.500 5 4 3.800 5.500 3 7 3Z',
    jaws: 'M2 4h20v5l-2.500 3.500L17 9l-2.500 3.500L12 9l-2.500 3.500L7 9l-2.500 3.500L2 9Zm2.500 9.500L7 17l2.500-3.500L12 17l2.500-3.500L17 17l2.500-3.500L22 17v3H2v-3Z',
    paw: 'M12 11c3.500 0 6.500 3.500 6.500 6.500 0 2-1.300 3-3 3-1.500 0-2-.8-3.500-.8s-2 .8-3.500 .8c-1.700 0-3-1-3-3C5.500 14.500 8.500 11 12 11ZM4.500 8c1.300 0 2.300 1.200 2.300 2.700S5.800 13 4.500 13s-2.300-1-2.300-2.300S3.200 8 4.500 8Zm15 0c1.300 0 2.300 1.200 2.300 2.700s-1 2.300-2.300 2.300-2.300-1-2.300-2.300S18.200 8 19.500 8ZM9 3c1.300 0 2.300 1.300 2.300 3S10.300 9 9 9 6.700 7.700 6.700 6 7.700 3 9 3Zm6 0c1.300 0 2.300 1.300 2.300 3s-1 3-2.300 3-2.300-1.300-2.300-3S13.700 3 15 3Z',
    sun: 'M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm-1-6h2v4h-2Zm0 18h2v4h-2ZM1 11h4v2H1Zm18 0h4v2h-4ZM3.500 5 5 3.500 7.800 6.300 6.300 7.800Zm12.700 12.700 1.500-1.500 2.800 2.800-1.500 1.500ZM5 20.500 3.500 19l2.800-2.800 1.500 1.500ZM17.700 7.800l-1.500-1.500L19 3.500 20.500 5Z',
    hammer: 'M4 3h16v7h-6v12h-4V10H4Z', cross: 'M9.500 2h5v7.500H22v5h-7.500V22h-5v-7.500H2v-5h7.500Z',
    eye: 'M12 5c5 0 8.500 3.500 10.500 7-2 3.500-5.500 7-10.500 7S3.500 15.500 1.500 12C3.500 8.500 7 5 12 5Zm0 2.800a4.200 4.200 0 1 0 0 8.400 4.200 4.200 0 0 0 0-8.400Zm0 2.400a1.800 1.800 0 1 1 0 3.600 1.800 1.800 0 0 1 0-3.600Z',
    scream: 'M12 2c5 0 8 4 8 9.500S17 22 12 22 4 17 4 11.500 7 2 12 2ZM8.500 8a1.800 2.300 0 1 0 0 4.600 1.800 2.300 0 0 0 0-4.600Zm7 0a1.800 2.300 0 1 0 0 4.600 1.800 2.300 0 0 0 0-4.600ZM12 13.500c-1.700 0-2.700 1.500-2.700 3.300s1 3 2.700 3 2.700-1.200 2.700-3-1-3.300-2.700-3.300Z',
    bolt: 'M14 1.500 4.500 13.500H11L9 22.500 19.500 10H13Z', wave: 'M2 8c2.500-3.500 5-3.500 7.500 0s5 3.500 7.500 0c1.700-2.300 3.300-3 5-2v3.500c-1.500-.8-2.500 0-3.700 1.600-3 4-7 4-10.300 0C6 8.700 5 9 2.500 12.500L2 12Zm0 7.500c2.500-3.500 5-3.500 7.500 0s5 3.500 7.500 0c1.700-2.300 3.300-3 5-2V17c-1.500-.8-2.500 0-3.700 1.600-3 4-7 4-10.300 0C6 16.200 5 16.500 2.500 20L2 19.500Z',
    leaf: 'M21.500 2.500c1 9-1.500 16-9 17-2.500.3-4.500-.4-6-1.500L4 21.500 2.500 20 5 16.500C3 11.500 6 7 11 5.500c4-1.200 7.500-.8 10.500-3ZM17 7c-4 2-7.500 5-10 8.500 1 .8 2 1 3 1C12.500 14 15 11 17 7Z',
    drop: 'M12 2c3 5 6.500 8 6.500 13a6.500 6.500 0 0 1-13 0C5.500 10 9 7 12 2ZM8.500 14.500c0 2.500 1.500 4 3.500 4.300v-1.600c-1.200-.3-1.900-1.200-1.900-2.700Z',
    chain: 'M8.500 3a5.500 5.500 0 0 1 5.300 4h-3a2.700 2.700 0 1 0 0 3h3a5.500 5.500 0 0 1-2.300 3l-1.300-1.200A5.500 5.500 0 1 1 8.500 3Zm7 7a5.500 5.500 0 1 1-5.300 7h3a2.700 2.700 0 1 0 0-3h-3a5.500 5.500 0 0 1 5.300-4Z', bark: 'M9 2h6l1 7 4-3 1 2-4.500 4.500L18 22H6l1.500-9.500L3 8l1-2 4 3Zm2 4v5h2V6Zm0 7-.5 6h3L13 13Z',
    medal: 'M8 2h3l1 3 1-3h3l-2 6.200a7 7 0 1 1-4 0ZM12 10.500l-1.2 2.7-2.9.3 2.2 1.9-.7 2.9 2.6-1.5 2.6 1.5-.7-2.9 2.2-1.9-2.9-.3Z',
    bomb: 'M14.5 4.5 17 3l1.200 1.800L16 6.500l1.300 1.700a8 8 0 1 1-4.600-2.900ZM7 13a4 4 0 0 1 3-3.500l-.4-1.300A5.500 5.500 0 0 0 5.700 13ZM19 2l.6 1.700L21.500 4l-1.700.8-.3 1.700-.8-1.500Z',
    flask: 'M9 2h6v2.200h-1V8c3 1.2 5 3.7 5 6.700A7 7 0 0 1 12 22a7 7 0 0 1-7-7.300C5 11.7 7 9.2 10 8V4.200H9ZM7 14.500c2-1 3.2.9 5 .7s3-1.500 5-1c-.3-2-1.800-3.600-4.200-4.500h-1.600C8.800 10.600 7.200 12.300 7 14.500Z',
    step: 'M3 6.5 9 12l-6 5.500V14l2.2-2L3 10ZM9.5 6.500l6 5.5-6 5.500V14l2.2-2-2.200-2ZM16 6.500l6 5.5-6 5.500V14l2.2-2-2.200-2Z', star: 'M12 1.500 14.800 9l7.700.3-6 4.800 2 7.400L12 17.200l-6.500 4.300 2-7.400-6-4.800L9.200 9Z',
    sheep: 'M7 7a4 4 0 0 1 7-1 3.500 3.500 0 0 1 5 3 3.500 3.500 0 0 1-1 6.500V20h-2v-3.500h-6V20H8v-3.500A4 4 0 0 1 5 13c-2 .3-3.500-1-3.500-3S3 7 5 7.500Zm-3.500 2.200a.9.9 0 1 0 0 1.800.9.9 0 0 0 0-1.800Z',
    totem: 'M8 2h8l2 4-2 2v3l2 2-2 3v6H8v-6l-2-3 2-2V8L6 6Zm1.700 2.700v1.600h1.600V4.700Zm3 0v1.600h1.600V4.700ZM10 12.200v1.600h4v-1.600Z',
    cat: 'M4 3l5 3.500h6L20 3v10c0 5-4 8-8 8s-8-3-8-8Zm3.500 8v2l3 .8Zm9 0-3 2.800 3-.8ZM12 16l-1.500 1.500h3Z',
    bear: 'M5.500 3a3 3 0 0 1 3 1.800 9 9 0 0 1 7 0A3 3 0 1 1 20 8.500c.7 1.300 1 2.700 1 4.200C21 18 17 21 12 21s-9-3-9-8.300c0-1.500.3-2.900 1-4.200A3 3 0 0 1 5.500 3ZM8.500 10a1.200 1.200 0 1 0 0 2.400 1.200 1.200 0 0 0 0-2.400Zm7 0a1.200 1.200 0 1 0 0 2.400 1.200 1.200 0 0 0 0-2.400ZM12 14c-1.800 0-3 1-3 2.200s1.200 2 3 2 3-.8 3-2-1.200-2.200-3-2.200Z',
    wolf: 'M3 2.500 9 6.500h6l6-4-1.500 10L12 22 4.500 12.500ZM7.500 11l1 2.400 2.500-.4Zm9 0L13 13l2.500.4Z',
    clock: 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm0 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm-1 2.500h2v4l3 2-1 1.700-4-2.600Z',
    heart: 'M12 21C6 16.500 2.500 13 2.500 8.500A4.800 4.800 0 0 1 12 6.500a4.800 4.800 0 0 1 9.500 2C21.500 13 18 16.500 12 21Z',
    horn: 'M2 10l11-6v16L2 14ZM15 8.500c2 2 2 5 0 7l1.300 1.400c2.800-2.800 2.800-7 0-9.800ZM18 5.500c3.800 3.800 3.800 9.200 0 13l1.400 1.400c4.600-4.600 4.600-11.200 0-15.800Z',
    wing: 'M2 5c5 0 8 1.500 10 5 2-3.500 5-5 10-5-.5 3-2 5-4 6 1 .2 1.500.2 2 0-1 3-3 4.500-5.500 4.500L12 21l-2.500-5.500C7 15.500 5 14 4 11c.5.2 1 .2 2 0C4 10 2.500 8 2 5Z',
    moon: 'M15 2a10 10 0 1 0 7 15A9 9 0 0 1 15 2Z', spark: 'M9 2l1.800 5.200L16 9l-5.200 1.800L9 16l-1.800-5.200L2 9l5.200-1.800ZM17.500 13l1.200 3.300L22 17.500l-3.300 1.200L17.500 22l-1.200-3.300L13 17.500l3.300-1.200Z',
    up: 'M12 2l8 9h-4.500v4h-7v-4H4ZM8.500 17h7v2h-7Zm0 3.500h7V22h-7Z', cube: 'M12 1.500 21 6.500v11L12 22.500 3 17.500v-11ZM12 4.500 7 7.200l5 2.800 5-2.800ZM5.500 9.500v6.500l5.200 3v-6.500Zm13 0-5.200 3V19l5.200-3Z',
    root: 'M11 2h2v7c1.500 3 4 3.500 7 4l1 3c-3.500 0-6-1-7.500-2.500L14 22h-4l.5-8.500C9 15 6.500 16 3 16l1-3c3-.5 5.500-1 7-4Z', cloth: 'M3 14 14 3a4.900 4.900 0 0 1 7 7L10 21a4.900 4.900 0 0 1-7-7Zm7-3.500 3.500 3.500 1.500-1.500L11.500 9Z',
    aim: 'M11 1h2v4.100A7 7 0 0 1 18.900 11H23v2h-4.100A7 7 0 0 1 13 18.900V23h-2v-4.100A7 7 0 0 1 5.100 13H1v-2h4.100A7 7 0 0 1 11 5.100ZM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
  };
  const PIC = {}; for (const l of `sword impalingthrust valiantblow sacredstrike sigilvirtue spinningblades swing
axe grievousstrike bloodluststrike wildswings abandon sigilauthority
claws gash talonstrike claw rakingclaws tearapart raggedwound stranglewire ravage tigerhunger
crack breakarmor findgap hexbreaker
cut hamstring heavyblow wing cripplinghowl
turn payback overwhelm riposte answeringblow strikeback stormblades
skull finishoff death knockout markedgrave skull gravecoil playdead cursefrailty
rush charge cutoff leap rockethelmx
shove shieldbutt shieldcrush
fist skullrattle lowblow gutpunch eyejab maul dbash wartremor
boot pommelstrike kick runningkick sprint dash swift cleverpocketwatch slow daze stagform hobblingpoison cheetahstride travel
twin disarm disembowel slice maim openvein storm warbrooch
horn shout witheringshout warcry dreadfulhowl
hammer groundslam judge swiftverdict hammer sigiljustice hammerreckoning
flame berserkfury boilingblood bloodwrath enrage setablaze fireburst burn lava flame burstflame wardfire firetrapx clearmind deathoath retributionedge firedart
shield raiseshield ironbulwark sacredshield wordwarding barrier wardshadow wardfrost manaward knightbulwark skullshield stormshield stoneskin
heart finalstand healinghands lastprayer sharedsoul eatmagic
sun hallowedground banishevil sacredburst sacredflame atonement sigiljusticestun ignition wavefire flare burningtotem
bolt sacredjolt bolt chain whirlpoolbolt commandlightning
eye repelevil pain mark blind cursetorment charm drawmana
cross sacredlight gleamlight flash greatheal contritionheal restorex travelingprayer vigillight wave mendingtide healingcurrent mendingtouch rapidmending heal2
up blessedfavor iceveins beastfury quickdraw racingpulse battletrance surgepower arcanemight furyseer brightidea forethought suddenwinter readymind naturehaste cleanrage duskfalls
ring bubble wardingblessing firemirror frostmirror shadowmirror
wing freedom hawk glide eagleview owlform
spark purify unravelenemy unravelmagic purgedisease stripmagic drawoutpoison liftcurse eatenemymagic liftcursewild purgepoison fairylight dustmagic
arrow steadyshot longshot shot dazingshot disorientingshot
arrows arcane multi arcanedarts
snake snakebitearrow drainingarrow weaselbite
paw menace pounce beastshadow pet
jaws trap chillingtrap bite ripopen
aim plannedkill taunt frightenbeast
step leapback shortjump escape
blur parryingstance sidestep phantomstrike shadowmeld
hood sneak disappearx prowl shadeveil shadeform
dagger wickedstrike backthrust ambush shiv rupture2
drop deepbleed creepingrot saplife drain stealmana bloodmana raveningplague leechingembrace wound searmana
comet mindspike fireball greatfireball spiritflame arcanesurge arcanefury shadow burnash fallingstar smite
wave mindlash mindcontrol torture contrition singe
scream scream fear beguile cursebabbling offeringx
hush silence counter earth sealmagic
medal warmedallion refusefall breakfree tidewatercharm wardfear
flake icebolt ringfrost frost cone bittercold
cube encaseice
shard iciclespear
sheep turnsheep sleepsheep
totem ground quakingtotem clingingearthtotem burningtotem manatide
root graspingearth roots thornygrasp rootscc betterhamstring
wolf wolf
moon moonlight moonbeam wintersleep sleep
leaf slowbloom newgrowth spreadingbloom swarm natureanger quickenspirit readley rapidhealing
bark bark
cat catform cat
bear bearform bear furioushealing feralbite
clock curseweariness
flask heal manapot ragepot unboundpotion potionloosening lip restore shadowpot frostpot firepot naturepot tea
cloth bandage
bomb ironbomb demolitioncharge
star stun incap impact lightsout eruption
chain netlauncher root
drop stone`.split('\n')) { const [g, ...ids] = l.split(' '); for (const k of ids) PIC[k] = g; }
  const TINT = { physical: '#e9ece2', fire: '#ff9a4d', frost: '#8fd6ff', shadow: '#c79bff', holy: '#ffe08a', nature: '#93e07a', arcane: '#f2a8f0' }, DYE = { warmedallion: '#ffd873', refusefall: '#ffd873', heal: '#ff7a6b', stone: '#93e07a', manapot: '#7ab8ff', ragepot: '#ff8a4a', unboundpotion: '#ffe08a', potionloosening: '#ffb04d', swift: '#93e07a', turnsheep: '#f2c8f0', bloodwrath: '#ff7a6b', bandage: '#f2e4d0' };
  // What an ability is for. The groups are in the order a player needs them in a hurry.
  const USE = [['break', 'Break free'], ['stop', 'Interrupt'], ['hold', 'Control'], ['save', 'Defend'], ['heal', 'Heal'], ['clean', 'Dispel'], ['boost', 'Power up'], ['form', 'Change form'], ['move', 'Move'], ['item', 'Items'], ['hurt', 'Damage']];
  const HARDS = Combat.HARD, isHard = x => HARDS.includes(x), base = k => A[k] ? k : A[String(k).replace(/(slow|cc)$/, '')] ? String(k).replace(/(slow|cc)$/, '') : k; // the rules name some effects after the ability that caused them
  const use = k => { const a = A[k] || {}, b = a.buff || {}; if (a.trinket && k !== 'warmedallion' && !a.cc && !a.frees && !b.refl) return b.spd ? 'move' : 'boost'; if (a.item) return 'item'; if (a.brk || a.frees && a.frees.some(isHard) && !a.shift && !b.immAll && !a.push) return 'break'; if (a.kick) return 'stop'; if (a.shift) return 'form'; if (a.push && a.me || b.spd || a.leap && !a.cc || a.sneak && !a.disappearx) return 'move';
    if (a.cc || a.petcc || a.slow && (a.dmg || 0) < 150 || a.foe && a.foe.castx) return 'hold'; if (a.strip && !a.dmg || a.cures && !a.buff) return 'clean'; if (a.me && (a.heal || a.healPct || a.hot)) return 'heal'; if (a.abs || a.disappearx || a.dropcast || b.immAll || b.immPhys || b.inp < 1 || b.inPhys < 1 || b.inMagic < 1 || b.dodge && a.me || b.block || b.refl || b.imm || b.ground || b.ward || b.quakingtotem || b.mend || b.thornygrasp || b.thorns) return 'save';
    if (a.me || a.gain && !a.dmg || !a.dmg && !a.dot && a.cp) return 'boost'; return 'hurt'; };
  const FALL = { break: 'medal', stop: 'hush', hold: 'star', save: 'shield', heal: 'cross', clean: 'spark', boost: 'up', form: 'paw', move: 'step', item: 'flask', hurt: 'sword', dot: 'drop', hot: 'cross', immune: 'ring', buff: 'up', magic: 'spark', curse: 'eye', poison: 'snake', disease: 'drop' };
  if (!N.ability.mcrush) N.ability.mcrush = 'Crushing Blow';
  // Spells that hit everything near them have their own pictures, found by id
  Object.assign(G, {hail:'M7 2a5 5 0 0 1 9.500 1A4.500 4.500 0 0 1 17 12H6.500A5 5 0 0 1 7 2ZM5 14l2.200 4L5 22l-2.200-4ZM12 14l2.200 4L12 22l-2.200-4ZM19 14l2.200 4L19 22l-2.200-4Z', firerain:'M8 1.500 6 9.500 9.500 8.500 7 16.500 1.500 21 3 13.500 1.500 11ZM16 1.500 14 9.500 17.500 8.500 15 16.500 9.500 21 11 13.500 9.500 11ZM22 5.500 21 11.500 22.500 11 20 18 16.500 21 17.500 15 18.500 11Z', volley:'M5 1.500 7.500 6H6v9H4V6H2.500ZM12 6l2.500 4.500H13V20h-2v-9.500H9.500ZM19 1.500 21.500 6H20v9h-2V6h-1.500ZM3 17h4l-2 5ZM17 17h4l-2 5Z', storm:'M3 3h18v3H3ZM5 8h14v3H7.500ZM8 13h10v3h-7.500ZM10.500 18H16l-4.500 4.500Z', nova2:'M12 1l2 6.500L20 4l-3.500 6L23 12l-6.500 2L20 20l-6-3.500L12 23l-2-6.500L4 20l3.500-6L1 12l6.500-2L4 4l6 3.500ZM12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5Z', sweep:'M2 13C5 5 12 1.500 22 3c-7 1-12 4-14.500 9H11l-6 7-5-7ZM11 20c5-1 9-4 11-9 .5 6-3 10.500-11 12Z'});
  const WIDE = {icestorm:'hail', firefromabove:'firerain', volley:'volley', howlingstorm:'storm', arcaneburst:'nova2', explodingtotem:'nova2', sacredburst:'nova2', pillarfire:'flame', cleave:'sweep', swipe:'sweep', hallowedground:'sweep'};
  for (const k in WIDE) if (A[k] && !PIC[k]) PIC[k] = WIDE[k];
  const svg = (k, kind) => { k = base(k); return `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${G[PIC[k] || PIC[kind] || FALL[kind] || FALL[use(k)]]}"/></svg>`; };
  const EXTRA = { ...N.cc, slow: 'Slowed' }, name = k => T(N.ability[k] || N.ability[base(k)] || EXTRA[k] || k), tint = k => { k = base(k); return DYE[k] || TINT[(A[k] || {}).school] || TINT.physical; };
  const short = k => { if (k === 'readymind') return 'Presence'; let n = name(k).replace(/^.*: /, '').replace(/ (Potion|Totem)$/, ''); while (n.length > 14 && / /.test(n)) n = n.replace(/^\S+ /, '').replace(/^((of|to|the|for) )+/i, ''); return n; }; // room for about fourteen letters under a button
  const sec = n => n >= 60 ? `${+(n / 60).toFixed(1)} min` : `${+n.toFixed(1)} s`, pct = n => Math.round(Math.abs(n) * 100) + '%', and = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1] : l[0];
  const CC = { stun: 'Stuns', fear: 'Fears', incap: 'Incapacitates', turnsheep: 'Turns them into a sheep', blind: 'Blinds', sleep: 'Puts them to sleep', charm: 'Charms', root: 'Roots', silence: 'Silences', disarm: 'Disarms' }, CCN = { stun: 'stuns', fear: 'fears', incap: 'saps and traps', turnsheep: 'polymorphs', blind: 'blinds', sleep: 'sleep', charm: 'charms', root: 'roots', slow: 'slows', silence: 'silences', disarm: 'disarms' };
  const NEED = { mind: 'only players in normal form or non-elite humanoids', stealth: 'only while hidden', stealthBehind: 'only while hidden and behind them', behind: 'only from behind', front: 'only from the front', dodged: 'only after they dodge', dodgedMe: 'only after you dodge', parried: 'only after you parry', guarded: 'only after you block', calm: 'only out of combat', knockout: 'only while hidden, before the fight', fresh: 'only to open the fight', undead: 'only against undead and demons', evil: 'only against a demon', beast: 'only against beast forms', mortalform: 'not on shapeshifters', burning: `only while ${N.ability.setablaze} burns`, hot: 'only with a heal over time on you' };
  const about = k => { const a = A[k]; if (!a) return ''; const trap = a.arm ? 'Leaves a trap at your feet. ' : ''; const b = a.buff || {}, e = a.foe || {}, n = a.next || {}, o = [], w = b.dur || e.dur, soft = ['incap', 'turnsheep', 'blind', 'sleep', 'charm'], add = (x, t) => { if (x) o.push(t); };
    add(a.shield, 'Requires a shield');
    add(k === 'triumphantblow', 'Strike within 15 seconds of a kill to heal 10% of your health');
    add(k === 'wildswings', 'Gain 5 Rage on each of your next four melee hits');
    add(k === 'bloodluststrike', 'Run faster for 4 seconds and heal on your next three hits');
    add(k === 'maim', 'Deals 50% more damage to targets coated in your poison');
    add(k === 'shiv', 'Applies your chosen poison on hit');
    add(k === 'stormblades', 'Strike a second nearby enemy with each melee hit');
    add(k === 'openvein', 'Increases Deep Bleed damage by 30% for 15 seconds');
    add(k === 'markedgrave', 'After 4 seconds, repeats 35% of the damage you dealt in that time');
    add(k === 'slice', 'Each combo point adds 3 seconds to the 6 second base duration');
    add(k === 'judge', 'Spends your active sigil for a stronger verdict');
    add(k === 'swiftverdict', 'Uses your sigil and keeps it active');
    add(b.onBlock, 'Your blocks deal Holy damage');
    add(k === 'mindcontrol', 'Force them to attack your other target or walk away if alone');
    add(k === 'manatide', 'Restore 6 mana every 3 seconds within 20 yards of the totem');
    add(k === 'burningtotem', 'Burn a foe within 20 yards of the totem every 3 seconds');
    add(k === 'clingingearthtotem', 'Halve enemy speed within 10 yards of the totem');
    add(a.tag === 'earthTotem', 'Replaces your other earth totem');
    add(k === 'arcanesurge', 'Build up to four Arcane Charges');
    add(k === 'arcanefury' || k === 'arcanedarts', 'Spend Arcane Charges for 12% more damage each');
    add(k === 'singe', 'Fire specialists raise fire damage by 3% per hit, up to five times');
    add(k === 'whirlpoolbolt', 'Spend up to five melee charges for 10% more damage each');
    add(a.frees && a.frees.length, k === 'warmedallion' ? 'Breaks anything that holds you' : `Breaks ${and((a.frees || []).map(x => CCN[x]).filter((x, i, l) => l.indexOf(x) === i))}`); add(a.kick, `Interrupts a cast and locks that school for ${sec(a.kick || 0)}`);
    if (a.cc) o.push(`${CC[a.cc[0]]} for ${a.ccPer ? `up to ${sec(a.cc[1] + a.ccPer * 4)}` : sec(a.cc[1])}${soft.includes(a.cc[0]) ? ', until hit' : ''}`); if (a.slow) o.push(`Slows by ${pct(a.slow[0])} for ${sec(a.slow[1])}`); add(a.leap, 'Leaps to them'); add(a.petcc, 'Drives off their demon');
    add(a.cures, `Removes ${and((a.cures || []).map(x => ({ magic: 'magic', poison: 'poison', disease: 'disease', curse: 'curses', bleed: 'bleeding' })[x]))}`); add(a.strip, 'Strips a magic buff from them'); add(a.heal || a.healPct || a.hot && a.me, a.healPct === 1 ? 'Heals you completely' : a.hot ? `Heals over ${sec(a.hot[1])}` : a.dmg ? 'Hurts them and heals you' : 'Heals you'); add(a.leech, 'Heals you for part of the damage'); add(a.abs, `Absorbs ${a.only ? a.only + ' ' : ''}damage`); add(a.mana, 'Restores mana'); add(a.tap, 'Turns health into mana'); add(a.gain && a.me, a.gain && `Gives ${a.gain} ${k === 'tea' ? 'energy' : 'rage'}`);
    add(b.immAll, b.frozen ? 'Nothing can hurt you, but you can’t act' : 'Nothing can hurt or hold you'); add(b.immPhys, 'Weapons can’t hurt you'); add(b.inp < 1 || b.inPhys < 1 || b.inMagic < 1, `Take ${pct(1 - (b.inp || b.inPhys || b.inMagic || 1))} less ${b.inPhys ? 'weapon ' : b.inMagic ? 'spell ' : ''}damage`); add(b.dodge && !b.parry, `Dodge ${pct(b.dodge || 0)} more`); add(b.parry, 'Dodge and parry far more'); add(b.block, `Block ${pct(b.block || 0)} more`); add(b.thorns, 'Hurts whoever hits you'); add(b.orbs, 'Shocks whoever hits you'); add(b.ground, 'Swallows the next spell cast at you'); add(b.quakingtotem, 'Keeps breaking fears, charms and sleep'); add(b.ward, 'Stops the next fear'); add(b.refl, `Sends the next ${b.refl} spell back`); add(b.mend, 'Heals you when you’re hit'); add(b.thornygrasp, 'Roots whoever hits you'); add(b.imm && !a.frees || b.imm && a.item, `Immune to ${and((b.imm || []).map(x => CCN[x]))}`);
    const up = (b.out > 1 ? b.out : 0) || b.outPhys || b.outMagic; add(up, up && `Deal ${pct(up - 1)} more damage`); add(b.pet, 'Enrages your pet'); add(b.haste, `Attack ${pct((b.haste || 1) - 1)} faster`); add(b.castx, 'Cast faster'); add(b.crit, `${pct(b.crit || 0)} more critical strikes`); add(b.regen, 'Energy returns twice as fast'); add(b.mregen, 'Mana returns faster'); add(b.spd, `Run ${pct((b.spd || 1) - 1)} faster`); add(b.onhit || b.proc, 'Your swings deal extra holy damage'); add(b.stunhit, 'Your swings can stun');
    add(n.instant, 'Your next spell is instant'); add(n.crit, k === 'blessedfavor' ? 'Your next heal is a critical strike' : 'Your next attack is a critical strike'); add(a.reset, 'Resets your other big cooldowns'); add(a.sneak, 'Hide from sight'); add(a.dropcast, 'Makes them lose their target'); add(a.sees, 'Reveals the hidden'); add(a.push && a.me, 'Leap out of reach'); if (a.shift) o.push(({ cat: 'Turn into a cat, for combo points and stealth', bear: 'Turn into a bear, for armor and stuns', travel: 'Turn into a cheetahstride and run', owlform: `${N.form.owlform}, for stronger spells`, shadow: 'Stronger shadow spells, and weapons hurt less' })[a.shift] || 'Changes your form');
    add(a.wound, 'Halves their healing'); add(a.breakarmor, 'Weakens their armor'); add(e.castx, 'They cast slower'); add(e.outPhys, 'They hit softer'); add(e.haste, 'They attack slower'); add(e.inPhys || e.inShot || e.inNature, `They take more ${e.inShot ? 'shot' : e.inNature ? 'nature' : 'weapon'} damage`); add(e.vamp, 'Your shadow damage heals you'); add(e.seen, 'They can’t hide'); add(a.burn || e.drain, 'Burns their mana'); add(a.dot && !a.leech, a.dot && `Damage over ${sec(a.dot[1])}`); add(a.held, 'Hits hard while they’re frozen'); add(a.fin, 'Uses combo points'); add(a.cp && !a.dmg, 'Gives combo points'); if (!o.length && (a.dmg || a.dmgPer)) o.push(a.dmg > 290 ? 'A heavy hit' : 'A quick hit'); else add(a.dmg > 290, 'Hits hard');
    const lower = x => /^(Your|You|They|Nothing|Turn|Leaps)/.test(x) ? x[0].toLowerCase() + x.slice(1) : x[0].toLowerCase() + x.slice(1), t = o.slice(0, 4).map((x, i) => i ? lower(x) : x).join('. ').replace(/\. (.)/g, (m, c) => '. ' + c.toUpperCase()) + '.', q = [];
    if (w && w < 60 && k !== 'slice') q.push(`lasts ${sec(w)}`); if (a.need === 'foeBelow') q.push(`only below ${pct(a.below)} health`); else if (NEED[a.need]) q.push(NEED[a.need]); if (a.cast) q.push(`${sec(a.cast)} ${a.chan ? 'channel' : 'cast'}`); if (a.cd) q.push(`${sec(a.cd)} cooldown`); if (a.form && !a.shift) q.push(T(N.form[a.form]).toLowerCase()); if (a.item) q.push('one per fight'); return T(trap + t + (q.length ? ' ' + q.join(', ').replace(/^./, c => c.toUpperCase()) + '.' : '')); };
  const why = (code, cc, res) => code === 'cc' ? `You’re ${(cc && EXTRA[cc.kind] || 'held').toLowerCase()}` : code === 'res' ? `Not enough ${(res || 'mana').toLowerCase()}` : code === 'locked' ? 'That’s locked right now' : N.why[code] || N.why.target;

  // Physical keys are presentation preferences. Never send them with a rotation.
  const defaults='1234567890-=', permitted=defaults+'BCFGIKLMNOPRTUVXYZ';
  const profile=()=> 'sherwood.actionKeys.'+(WI.ui?.desktop?.profile?.()||WI.ui?.c?.id||'guest');
  function bindings(){
    try{
      const raw=localStorage.getItem(profile());
      if(raw?.length===COUNT&&new Set(raw).size===COUNT&&[...raw].every(k=>permitted.includes(k)))return raw;
    }catch{}
    return defaults;
  }
  function labelKeys(buttons,keys){
    buttons.forEach((b,i)=>{
      const key=b.querySelector('kbd')||document.createElement('kbd');
      key.textContent=keys[i];
      key.setAttribute('aria-hidden','true');
      b.setAttribute('aria-keyshortcuts',keys[i]);
      // Keep the SVG holder first and ability name last across pilot changes.
      if(!key.parentNode)b.lastChild.before(key);
    });
  }
  let layout;
  function setBinding(key){
    const keys=[...layout],used=keys.indexOf(key);
    if(used>=0)keys[used]=keys[at];
    keys[at]=key;
    layout=keys.join('');
    draw();
  }
  // Slots 0 to 3 ring the attack button, 4 to 8 ring those, 9 to 11 are the row above your moving thumb
  const spot = i => { if (i > 8) return null; const inner = i < 4, n = inner ? 3 : 4, a = Math.PI / 2 * (inner ? i : i - 4) / n + (inner ? 0 : .02), r = inner ? 110 : 174; return [Math.cos(a) * r, Math.sin(a) * r]; };
  function build(ring, row, tap) {
    // Keep keyboard traversal in slot order even when the touch layout wraps.
    ring.after(row);
    const all = []; for (let i = 0; i < COUNT; i++) { const b = document.createElement('button'); b.className = 'slot'; b.innerHTML = '<u></u><em></em><span></span>'; const p = spot(i); if (p) { b.style.right = `calc(var(--cx) + ${p[0]}px - var(--r))`; b.style.bottom = `calc(var(--cy) + ${p[1]}px - var(--r))`; } (p ? ring : row).append(b); tap(b, i); all.push(b); } return all; }
  function fill(btns, slots) { btns.forEach((b, i) => { const k = slots[i] || null; if (b.dataset.k === String(k)) return; b.dataset.k = k; b.className = 'slot' + (k ? '' : ' empty'); b.style.setProperty('--tint', k ? tint(k) : '#fff'); b.firstChild.innerHTML = k ? svg(k) : ''; b.lastChild.textContent = k ? short(k) : ''; b.setAttribute('aria-label', k ? name(k) : 'Empty slot');
    b.title=k?name(k)+' · '+about(k):'Empty slot';
    b.style.order=i;
 }); }

  // ---- the screen where you assign them
  let level = 60, L = null, at = 0, done = null, btns = null, box = null;
  const PETS = N.pet;
  function draw() {
    labelKeys(btns,layout);
    $('kitKey').value=layout[at];
    $('kitKey').setAttribute('aria-label','Key for action '+(at+1));
    fill(btns, L.slots); btns.forEach((b, i) => b.classList.toggle('sel', i === at)); const k = L.slots[at], loop = Combat.trainedPlan(L,level).loop.map(s => s.do);
    $('kitName').textContent = k ? name(k) : 'Empty slot'; $('kitAbout').textContent = k ? (Combat.unlock(k)>level ? 'Unlocks at level '+Combat.unlock(k)+'. ' : '')+about(k) : 'Pick an ability above to put it here.'; $('kitOff').hidden = !k;
    const choices = Combat.options(L.cls, L.spec, L.race).filter(x => !Loadout.wrongPet(x, L.pet)), all = choices.filter(x=>Combat.unlock(x)<=level), one = { item: 'one potion, one bomb' };
    $('kitList').innerHTML = (L.cls === 'warlock' ? `<h3>Your demon</h3><div class="pets">${Combat.LIMIT.pets.map(p => `<button type="button" data-pet="${p}" class="${p === L.pet ? 'sel' : ''}">${T(PETS[p])}</button>`).join('')}</div>` : '') + USE.map(([u, t]) => { const l = all.filter(x => use(x) === u); return l.length ? `<h3>${t}${one[u] ? `<small>${one[u]}</small>` : ''}</h3>` + l.map(x => `<button type="button" data-k="${x}" class="${L.slots.includes(x) ? 'in' : ''}${x === k ? ' sel' : ''}" style="--tint:${tint(x)}">${svg(x)}<span>${name(x)}${loop.includes(x) ? '<small>in Attack</small>' : A[x].trinket && x !== 'warmedallion' ? '<small>second trinket</small>' : ''}</span></button>`).join('') : ''; }).join('');
    const later=choices.filter(x=>Combat.unlock(x)>level).sort((a,b)=>Combat.unlock(a)-Combat.unlock(b));
    if(later.length)$('kitList').insertAdjacentHTML('beforeend','<h3>Coming up</h3>'+later.map(x =>
      `<button type="button" disabled style="--tint:${tint(x)};opacity:.7">${svg(x)}<span>${name(x)}<small>Level ${Combat.unlock(x)}</small></span></button>`).join(''));
    btns.forEach((b,i)=>{b.style.opacity=Combat.unlock(L.slots[i])>level?'.45':'';});
  }
  const put = k => { Loadout.put(L, at, k); draw(); };
  function shut() {
    try{localStorage.setItem(profile(),layout);}catch{}
    box.classList.remove('open'); box.inert = true; if (done) done(L); }
  function init() {
    box = document.createElement('section'); box.id = 'kit'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Your battle buttons'); box.inert = true;
    box.innerHTML = '<header><h2>Your battle buttons</h2><button type="button" id="kitDone">Done</button></header><div id="kitList"></div><div id="kitInfo"><div><b id="kitName"></b><p id="kitAbout"></p></div><label id="kitKeys">Action key<select id="kitKey"></select></label><button type="button" id="kitKeyReset">Reset keys</button><button type="button" id="kitOff">Take off</button></div><div id="kitPad"><div id="kitRow"></div><button type="button" id="kitReset">Suggested layout</button><div id="kitRing"><i id="kitAtk">Attack</i></div></div>'; document.body.append(box);
    for(const key of permitted)$('kitKey').add(new Option(key,key));
    $('kitKey').onchange=e=>setBinding(e.target.value);
    $('kitKeyReset').onclick=()=>{layout=defaults;draw();};
    btns = build($('kitRing'), $('kitRow'), (b, i) => { b.onclick = () => { at = i; draw(); const s = document.querySelector('#kitList .sel'); if (s) s.scrollIntoView({ block: 'nearest' }); }; });
    $('kitList').onclick = e => { const b = e.target.closest('[data-k]'), p = e.target.closest('[data-pet]'); if (b) put(b.dataset.k); else if (p) { Loadout.setPet(L, p.dataset.pet); draw(); } }; $('kitOff').onclick = () => { L.slots[at] = null; draw(); }; $('kitReset').onclick = () => { const selected = L.pet, d = Combat.defaults(L.cls, L.spec, L.race, L.feral); Object.assign(L, { slots: d.slots, bag: d.bag, trinket: d.trinket }); if (d.cls === 'warlock') Loadout.setPet(Object.assign(L, {pet:d.pet}), selected); draw(); }; $('kitDone').onclick = shut;
    box.addEventListener('keydown', e => { if (e.key === 'Escape') shut(); });
  }
  // loadout: a legal v2 loadout (Loadout.fit). cb gets the changed copy when they are done.
  function open(loadout, cb, lvl=60) { level=lvl; if (!box) init(); layout=bindings(); done = cb; L = JSON.parse(JSON.stringify(loadout)); while (L.slots.length < COUNT) L.slots.push(null); at = 0; draw(); box.classList.add('open'); box.inert = false; $('kitList').scrollTop = 0; $('kitDone').focus({ preventScroll: true }); }
  window.Slots = { bindings, labelKeys, build, fill, svg, name, tint, why, open, use, about, base, COUNT, KIND: EXTRA };
})();
