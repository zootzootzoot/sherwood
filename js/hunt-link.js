// A creature fight in online play runs twice: here on the page, at once and without lag, and on the server, a moment later, from the
// same seed and the same inputs. The server's copy is the one that counts (server/hunts.js). This is the page's side of it.
//
// open(C, start, send) -> the object a fight screen plays with: {F, t, over, how, next(), log(), view(side), result(), press(ability, id?), target(id?), face(cue), move, flee, receive(m)}
{
// Hidden arrivals start as the same cue: {id, dir, sec}. What it was comes later, or never: {cue, dir, mob:[type, options]} or {cue, dir,
// player:options for make()}, with salt, which changes the dice so that nothing worked out before still holds. A cue lasts a moment longer
// than the wait for what comes, so an arrival always finds it, and a false alarm just fades.
const SPARE = .5, cue = (C, F, q) => C.cue(F, {...q, sec:q.sec + SPARE});
const creature = (C, x) => Object.assign(C.mob(...x), {from:x}); // what it was made from, so the road knows what to pay for it
const bring = (C, F, j) => {
  // Contact comes from the realm at the actual field coordinates. Never
  // fall back to a directional cue if this arrival is invalid or the pack is full.
  if (j.contact === true) {
    if (!Array.isArray(j.mob) || !Object.hasOwn(C.MOB, j.mob[0]) || !j.mob[1]) return false;
    return C.contact(F, creature(C, j.mob));
  }
  const m = j.mob ? creature(C, j.mob) : C.make(j.player.cls, j.player);
  if (!C.join(F, m, {cue:j.cue, tell:0, salt:j.salt})) return C.join(F, m, {dir:j.dir, tell:0, salt:j.salt}); // the cue is long gone: a bad connection
  if (m.stealth) { m.x = m.ox = F.a.x - Math.round(Math.sin(F.a.yaw) * 250) / 100; m.z = m.oz = F.a.z - Math.round(Math.cos(F.a.yaw) * 250) / 100; m.yaw = F.a.yaw; } // nobody looked: they are already at your back
  return true;
};
// How an input changes a fight. Page and server must do exactly the same, so there is only this one.
const apply = (C, F, [, kind, x, y, owner]) => {
  if (kind === 'q') return cue(C, F, x);
  if (kind === 'j') return bring(C, F, x);
  if (kind === 'c') { F.a.ctl = x; if (x === 'away') C.move(F, 'a', 0, 0); return; }
  if (kind === 's') return C.select(F, x);
  if (kind === 'f') return C.flee(F, 'a');
  // Late actions remain bound to the original actor, even after a correction.
  const side = F.ally ? F.selected : 'a';
  if (!side || F.ally && owner !== side) return;
  if (kind === 'p') C.press(F, side, x, y);
  else if (kind === 'm') C.move(F, side, x, y);
  else if (kind === 'l') C.face(F, side, x);
  else if (kind === 't') C.target(F, side, x);
};
// Include both positions, resources and the owner so a dropped handoff can
// trigger a resync before it makes a difference to damage or health.
const mark = F => {
  let h = F.s >>> 0;
  for (const f of [F.a, F.b, ...(F.foes || [])]) if (f) h = Math.imul(h ^ Math.round((f.hp || 0) * 1000) ^ Math.round((f.x || 0) * 1e6), 16777619) >>> 0;
  if (F.ally) {
    const party = JSON.stringify([F.selected, F.b.side, F.ally.focus, ...[F.a, F.ally].map(f =>
      [f.hp, f.res, f.x, f.z, f.gcd, f.cast, f.want, f.cd, f.touched, f.ctl])]);
    for (let i = 0; i < party.length; i++) h = Math.imul(h ^ party.charCodeAt(i), 16777619) >>> 0;
  }
  return h;
};
const begin = (C, spec) => {
  const a = C.make(spec.me.cls, spec.me), mobs = l => l.map(x => creature(C, x));
  if (!spec.mobs) return C.start(a, C.make(spec.foe.cls, spec.foe), spec.seed);
  const F = C.hunt(a, mobs(spec.mobs), spec.seed, {
    help:mobs(spec.help || []), party:spec.party, ally:spec.ally && C.make(spec.ally.cls, spec.ally)
  });
  if(spec.field)F.terrainAnchor=spec.field;
  if (spec.field && spec.opening) C.openHunt(F, spec.opening);
  return F;
};
// The realm syncs right after physical contact. Keep just that step's visible
// arrivals so the page can announce a new threat without replaying old hits.
const pack = (C, F) => C.save({...F, log:F.log.filter(e =>
  e.k === 'join' && !e.cue && e.type !== 'player' && e.t >= F.t - C.STEP - 1e-6)});
const open = (C, start, send) => {
  let F = begin(C, start.spec), n = 0, seq = 0, seen = 0, ended = null, lost = 0; const mine = [], due = []; F.a.ctl = 'live'; const every = Math.round(1 / C.STEP);
  const did = (x, m) => { apply(C, F, x); send({n:++seq, at:n, e:lost, ...m}); mine.push([seq, x]); }, put = x => {
    if (F.ally && ['p', 'm', 't', 'l'].includes(x[1])) {
      if (!F.selected || F.a.flee) return false;
      if (x.length === 3) x.push(null);
      x.push(F.selected);
    }
    did(x, {i:x.slice(1)});
    return true;
  };
  let going = false; // the server's clock starts with ours, when the opening scene is over
  const step = () => {
    if (!going) { going = true; send({n:++seq, at:n, go:1}); } // things the server sent take effect here, at the step they arrive, and the server is told which step that was
    for (const j of due.splice(0)) did([n, j.q ? 'q' : 'j', j.q || j.join], {got:j.no});
    C.step(F); n++; if (n % every === 0) { send({n:++seq, at:n, e:lost, mark:mark(F)}); while (mine.length && mine[0][1][0] < n - 40 * every) mine.shift(); }
  };
  const M = {
    dt:C.STEP, shared:true, get F() { return F; }, get n() { return n; }, get t() { return F.t; }, // the fight went on without this page when an enemy player joined it: then it is not over, only elsewhere
    get over() { return ended && ended.how === 'joined' ? null : ended ? ended.over || 'both' : F.over; }, get how() { return ended && ended.how || F.how; }, get ended() { return !!ended; }, get resyncs() { return lost; },
    next() { if (ended || F.over) return false; step(); return true; }, result() { return C.result(F); },
    view(side, o) { return C.view(F, side, o); }, log() { const l = F.log.slice(seen); seen = F.log.length; return l; },
    select(id) {
      if (!F.ally || F.over || F.a.flee || id !== null && (id !== 'a' && id !== 'p' || F.fixed && id !== F.fixed)) return false;
      return put([n, 's', id]);
    },
    press(k, id) { put(id === undefined ? [n, 'p', k] : [n, 'p', k, id]); }, target(id) { put([n, 't', id ?? null]); }, flee() { put([n, 'f']); },
    face(id) { put([n, 'l', id]); },
    move(x, z) { const r = v => Math.round(Math.max(-1, Math.min(1, v)) * 100) / 100; put([n, 'm', r(x), r(z)]); },
    receive(m) {
      if (m.k === 'start') { seq = lost = 0; mine.length = due.length = 0; } // connected again: a sync follows
      if (m.k === 'cue' || m.k === 'join') due.push(m);
      else if (m.k === 'sync') { // the server's copy differs or has gone on without us: start again from it, with what it has not seen yet, and take the lead again
        const lead = Math.max(n, m.n + m.lead), old = F.log; lost++; F = C.load(m.F); old.length = Math.min(old.length, 4000);
        n = m.n; // what it knows of and has not reached yet, then what is still on its way there
        const again = [...m.q, ...mine.filter(x => x[0] > m.seen).map(x => x[1])].sort((a, b) => a[0] - b[0]); let i = 0; while (n < lead && !F.over) { while (i < again.length && again[i][0] <= n) apply(C, F, again[i++]); C.step(F); n++; }
        for (const e of F.log) if (e.k !== 'join' || !old.some(x => x.k === 'join' && x.id === e.id)) old.push(e);
        F.log = old; seen = Math.min(seen, F.log.length);
      } else if (m.k === 'end') ended = m;
    },
  };
  return M;
};
const H = {open, apply, mark, begin, pack, bring};
if (typeof module !== 'undefined') module.exports = H; else globalThis.HuntLink = H;
}
