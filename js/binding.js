// What soulbinding means, in one place, for the page and the server.
//  classic: binds when picked up or worn. The single-player page keeps this.
//  chosen:  nothing binds by itself, whatever its quality. Each character may soulbind one piece of gear (c.soul, an item id),
//           which can then never be looted, sold, traded, vendored or disenchanted. The server uses this.
// c.sb records which items a character has worn. Only the classic rule reads it.
{
const G = globalThis.WI;
G.BINDING = {
  classic:{pickup:it => !!it.bop, worn:(c, it) => !!(c.sb && Object.hasOwn(c.sb, it.id) && c.sb[it.id])},
  chosen:{pickup:() => false, worn:() => false},
};
G.binding = 'chosen';
G.bindsOnPickup = it => G.BINDING[G.binding].pickup(it);
G.isWorn = (c, id) => Object.values(c.eq).includes(id);
// Copies in the bags that are not the soulbound one. Equal items stack, so one copy is kept back, and a worn copy counts as that one.
G.loose = (c, id) => { const n = Object.hasOwn(c.bag, id) ? c.bag[id] : 0; return n && c.soul === id && !G.isWorn(c, id) ? n - 1 : n; };
// Is every copy this character could sell bound?
G.bound = (c, it) => G.bindsOnPickup(it) || G.BINDING[G.binding].worn(c, it) || (c.soul === it.id && !G.loose(c, it.id));
// The soulbound item must stay with its character. The simulation undoes any change that breaks this.
G.soulKept = c => !c.soul || c.bag[c.soul] > 0 || G.isWorn(c, c.soul) || !!(c.trip && c.trip.home.bag[c.soul] > 0);
}
