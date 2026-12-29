// Multiplayer over the shared database of the page it runs in. Everything here degrades to solo play when there is no database.
// Paths: data/users/<id>/save2 (private; save2 is the second format) · armory/<id> · chat/<id> · camps/<id> (each written by its owner) · ah/<auction> (shared, lease-guarded)
{
const G = globalThis.WI, N = G.net = {db:null, uid:null, state:'connecting', armory:[], ah:[], chat:[], camps:[], cb:() => {}};
const wait = ms => new Promise(r => setTimeout(r, ms));
const retry = async f => { try { return await f(); } catch (e) { if (e && e.code !== 'unavailable') throw e; await wait(400 + Math.random() * 600); return f(); } };
const list = (path, key, map) => N.db.collection(path).onSnapshot(s => { N[key] = s.docs.map(d => { try { return map(d.id, d.data()); } catch (e) { return null; } }).filter(Boolean).flat(); N.cb(key); }, () => { N.cb(key); });
const S = (x, n = 40) => String(x == null ? '' : x).slice(0, n), num = (x, a, b) => Math.max(a, Math.min(b, +x || 0));
N.start = async () => {
  try {
    const cl = self.claude; if (!cl || !cl.use) throw 0;
    const [db, user] = await Promise.all([cl.use('db'), cl.use('user')]); if (!db || !user) throw 0;
    N.uid = await user.id(); if (!N.uid) throw 0; N.db = db; N.canWrite = (await user.can('data.write')) !== false; N.state = N.canWrite ? 'online' : 'readonly';
    // other players' documents are untrusted: rebuild each one field by field
    list('armory', 'armory', (id, d) => (d.chars || []).slice(0, 10).map(c => G.CLASSES[c.cls] && G.RACES[c.race] && {uid:id, id:S(c.id, 12), n:S(c.n, 30), race:c.race, cls:c.cls, spec:num(c.spec, 0, 3), role:/^(tank|heal|dps)$/.test(c.role) ? c.role : 'dps', lvl:Math.floor(num(c.lvl, 1, 60)), rate:{dps:num(c.dps, 0, 5000), hps:num(c.hps, 0, 9000), ehp:num(c.ehp, 1, 3e5), hp:num(c.hp, 1, 3e4), il:num(c.il, 0, 90)}, honor:num(c.honor, 0, 1e9), eq:Object.fromEntries(G.POS.filter(p => c.eq && typeof c.eq[p] === 'string' && G.item(c.eq[p])).map(p => [p, c.eq[p]])), prof:(c.prof || []).slice(0, 5).filter(x => G.PROFS[x[0]]).map(x => [x[0], num(x[1], 0, 300)]), dung:num(c.dung, 0, 1e6), at:num(c.at, 0, 1e14)}).filter(Boolean));
    list('ah', 'ah', (id, d) => typeof d.item === 'string' && G.item(d.item) ? [{id, side:d.side === 'buy' ? 'buy' : 'sell', item:d.item, left:Math.floor(num(d.left, 0, 1e6)), price:Math.floor(num(d.price, 1, 1e9)), by:S(d.by, 80), who:S(d.who, 30), cid:S(d.cid, 12), exp:num(d.exp, 0, 1e14), due:num(d.due, 0, 1e12), at:num(d.at, 0, 1e14)}] : null);
    list('chat', 'chat', (id, d) => (d.m || []).slice(-12).map(m => ({uid:id, n:S(m.n, 30), cls:G.CLASSES[m.c] ? m.c : 'warrior', x:S(m.x, 200), t:num(m.t, 0, 1e14)})));
    list('camps', 'camps', (id, d) => G.CAMPFX[d.b] ? [{uid:id, n:S(d.n, 30), b:d.b, o:S(d.o, 30), t:num(d.t, 0, 1e14)}] : null);
  } catch (e) { N.state = 'solo'; }
  N.cb('state');
};
const own = k => N.db.doc(`${k}/${N.uid}`);
N.loadSave = async () => { if (!N.db) return null; const s = await retry(() => N.db.doc(`data/users/${N.uid}/save2`).get()); return s.exists ? s.data() : null; };
N.save = async o => { if (!N.db || !N.canWrite) return; await retry(() => N.db.doc(`data/users/${N.uid}/save2`).set(o)); };
N.publish = async chars => { if (!N.db || !N.canWrite) return; await retry(() => own('armory').set({chars:chars.filter(c => !c.test && c.lvl >= 2).map(c => { const r = G.myRate(c); return {id:c.id, n:`${c.name} ${c.sur}`.trim(), race:c.race, cls:c.cls, spec:c.spec, role:G.spec(c).role, lvl:c.lvl, ...r, honor:c.honor, eq:{...c.eq}, prof:Object.entries(c.prof).map(([k, v]) => [k, v.s]).sort((a, b) => b[1] - a[1]).slice(0, 5), dung:c.st.dung, at:Date.now()}; })})); };
N.say = async (c, x) => { const mine = N.chat.filter(m => m.uid === N.uid).sort((a, b) => a.t - b.t).slice(-11).map(m => ({n:m.n, c:m.cls, x:m.x, t:m.t})); await retry(() => own('chat').set({m:[...mine, {n:`${c.name} ${c.sur}`.trim(), c:c.cls, x:x.slice(0, 200), t:Date.now()}]})); };
N.shareCamp = async (c, o) => { if (!N.db || !N.canWrite || c.test) return; await retry(() => own('camps').set({n:`${c.name} ${c.sur}`.trim(), b:o.buff, o:o.n, t:Date.now()})); };

// ---------- auction house ----------
// One document per listing. Buying, filling and collecting take a short lease on it first, so two players can never both get the last item.
G.CUT = .05; G.deposit = (it, q, h) => Math.max(1, Math.round(it.v * q * .05 * h / 12));
const locked = async (id, f) => {
  const ref = N.db.doc(`ah/${id}`); let got = null;
  for (let i = 0; i < 9 && !got; i++) { const r = await retry(() => ref.acquire({holder:`${N.uid}:${N.tab}`, ttlMs:5000})); if (r.acquired) got = r; else await wait(500 + Math.random() * 700); }
  if (!got) throw new Error('Someone else is buying this. Try again in a moment.');
  const s = await ref.get(), d = s.data(); if (s.exists && d && !d.item) await ref.delete().catch(() => {}); if (!s.exists || !d || !d.item) throw new Error('That listing is gone.'); return f(ref, {...d});
};
N.tab = Math.random().toString(36).slice(2, 8);
N.post = async (c, side, item, qty, price, hours) => { const ref = N.db.collection('ah').doc(); await retry(() => ref.set({side, item, left:qty, price, by:N.uid, who:`${c.name} ${c.sur}`.trim(), cid:c.id, at:Date.now(), exp:Date.now() + hours * 36e5, due:0})); };
// due: copper waiting for the seller, or items waiting for the buyer
N.trade = (id, qty, price) => locked(id, async (ref, d) => { if (d.left < qty || d.price !== price || d.exp < Date.now()) throw new Error('That listing changed. Look again.'); const n = {...d, left:d.left - qty, due:(d.due || 0) + (d.side === 'sell' ? qty * price : qty)}; n.tx = N.uid + N.tab + Date.now(); try { await ref.set(n); } catch (e) { const s = await retry(() => ref.get()); if (!s.exists || s.data().tx !== n.tx) throw e; } return n; }); // tx: tells a lost reply from a lost write
N.collect = (id, cancel) => locked(id, async (ref, d) => { if (d.by !== N.uid) throw new Error('Not yours.'); const end = cancel || d.left <= 0 || d.exp < Date.now(); if (end) await ref.delete(); else await ref.set({...d, due:0}); return {...d, end}; });
}
