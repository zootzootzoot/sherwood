// A creature that can stand in a fight: a Creature with the same handles as a Fighter, so scene/duel.js can treat both alike.
(function () {
  const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z), UP = V(0, 1, 0);
  const HIGH = { chest: .62, wR: .62, wL: .55, fR: .5, head: .92, pelvis: .45 }, OUT = { wR: .55, wL: .4, fR: .5 };
  const none = () => ({ on: 0, mesh: new T.Object3D() });
  const HURT = /^(hit|stag|dodge|guard|kneel)/, STILL = /^(gloat|win|crouch)$/;

  class Beast {
    constructor(look, scene) {
      this.look = look; this.scene = scene; this.kind = 'foe'; this.hero = false; this.wild = true;
      this.c = new Creature(look.kind, look.colour, scene, { cloth: look.cloth, size: look.size || 1 });
      this.root = this.c.root; this.h = this.c.h; this.trR = none(); this.trL = none(); this.cape = { mesh: new T.Object3D(), first: false }; this.body = { visible: true };
      this.B = { head: { visible: true }, eyes: null, oL: new T.Object3D(), oR: new T.Object3D() }; this.flash = V(0, 0, 0); this.vel = V(0, 0, 0); this.v = V(0, 0, 0); this.shove = V(0, 0, 0); this.walk = 0; this.act = null; this.reset();
    }
    reset() { const c = this.c; c.dead = -1; c.hit = c.hurt = 0; c.walk = 0; c.tilt.position.set(0, 0, 0); c.tilt.rotation.set(0, 0, 0); c.dis = 1; c.disTo = 0; this.body.visible = true; this.stun = this.held = this.guarding = this.free = false; this.charm = this.beam = null; this.vel.set(0, 0, 0); this.shove.set(0, 0, 0); this.flash.set(0, 0, 0); this.root.visible = true; return this; }
    get dis() { return this.c.dis; } set dis(v) { this.c.dis = v; }
    get disTo() { return this.c.disTo; } set disTo(v) { this.c.disTo = v; }
    get gone() { return this.c.gone; }
    at(bone, o = [0, 0, 0]) { const y = (HIGH[bone] || .6) * this.h; return V(o[0], y + o[1] * .5, o[2] + (OUT[bone] || 0) * (this.look.size || 1)).applyAxisAngle(UP, this.root.rotation.y).add(this.root.position); }
    play(n) { if (n === 'die') this.c.act('die'); else if (HURT.test(n)) this.c.hurt = 1; else if (!STILL.test(n)) this.c.act('hit'); }
    stop() {}
    push(x, z) { this.shove.x += x * .03; this.shove.z += z * .03; }
    dye() {}
    update(dt) {
      const c = this.c, sp = Math.hypot(this.vel.x, this.vel.z); c.walk = sp > .5 && !this.stun && !this.held ? 1 : 0; this.v.copy(this.vel); this.walk += dt * sp * 1.6;
      this.shove.multiplyScalar(Math.exp(-dt * 9)); c.mat.userData.uF.value.max(this.flash); this.flash.multiplyScalar(Math.exp(-dt * 12));
      const t = c.t; c.update(this.held ? 0 : this.stun ? dt * .35 : dt); if (c.walk) c.t = t + dt * Math.min(1.5, .35 + sp * .18); // legs keep pace with the ground
      c.tilt.position.x += this.shove.x; c.tilt.position.z += this.shove.z; if (this.stun) c.tilt.rotation.z += Math.sin(t * 6) * .05; if (!this.body.visible) this.root.visible = false;
      for (const [o, k] of [[this.B.oL, .16], [this.B.oR, -.16]]) { o.position.set(k, 0, 0).applyAxisAngle(UP, this.root.rotation.y).add(this.root.position); o.updateMatrixWorld(); }
    }
    hide() { this.root.visible = false; }
    free3d() { this.c.free(); }
  }

  // Bodies are kept between fights, because building one takes a moment. The least used go first.
  const kept = new Map(); let turn = 0;
  Beast.key = l => [l.kind, l.colour, l.cloth || '', l.size || 1].join();
  Beast.take = (look, scene) => { const k = Beast.key(look), list = kept.get(k) || kept.set(k, []).get(k); let b = list.find(x => !x.busy); if (!b) list.push(b = new Beast(look, scene)); b.busy = true; b.used = ++turn; return b.reset(); };
  Beast.give = b => { b.busy = false; b.hide(); };
  Beast.trim = (max = 10) => { const all = [...kept.values()].flat().filter(b => !b.busy).sort((a, b) => a.used - b.used); for (const b of all.slice(0, Math.max(0, all.length - max))) { const l = kept.get(Beast.key(b.look)); l.splice(l.indexOf(b), 1); b.free3d(); } };
  window.Beast = Beast;
})();
