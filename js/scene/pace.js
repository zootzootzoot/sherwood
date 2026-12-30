// Picks the sharpest picture that stays smooth. A phone may cap frames for its own reasons (Low Power Mode, or a page
// nobody has touched yet), so if a softer picture isn't any faster, the picture wasn't the problem and the sharp one comes back.
(function (root) {
  // Limit fill cost on large Retina displays. Manual resolution always wins.
  root.SceneScale = (w,h,dpr,auto,manual) => Math.min(dpr||1,
    manual||Math.min(auto,Math.sqrt(3200000/Math.max(1,w*h))));
  root.Pace = function (levels, start, apply) { // levels: pixels per point, low to high
    let level = start, tried = null, good = 0, ceiling = levels.length - 1, floor = 0;
    const set = l => { level = l; apply(l); };
    return {
      get level() { return level; },
      forget() { floor = 0; tried = null; good = 0; },          // after the first touch, when a cap may lift
      judge(ms, calm) {                                         // ms: middle frame time of the last batch
        const target = Math.max(17.6, floor * 1.06);
        if (tried) {
          const { from, was } = tried; tried = null;
          if (level < from) { if (ms > was * 0.88) { floor = Math.min(ms, was); set(from); } }
          else if (ms > was * 1.12 && ms > target) { ceiling = from; set(from); }
          return;
        }
        if (ms > target * 1.12 && level > 0) { good = 0; tried = { from: level, was: ms }; set(level - 1); }
        else if (calm && ms <= target * 1.05 && level < ceiling) { if (++good >= 4) { good = 0; tried = { from: level, was: ms }; set(level + 1); } }
      },
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
