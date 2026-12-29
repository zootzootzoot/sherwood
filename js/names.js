// What players read. The rules, saves and server only know ids such as n_12, and every text goes through here before it is shown.
// G.t(text) puts names in place of ids. G.th(html) does the same for the visible text of a piece of markup, leaving tags, arguments and <bdi>
// alone: <bdi> marks what players typed (names, chat), so nobody can write an id and have it change.
{
const G = globalThis.WI, N = G.NAMES || {};
G.t = s => { s = String(s ?? ''); return s.includes('n_') ? s.replace(/(?<![A-Za-z0-9_])n_\d+(?!\w)/g, m => Object.hasOwn(N, m) ? N[m] : m) : s; };
const EN = {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}, safe = s => { const out = G.t(s); return out === s ? s : s.replace(/(?<![A-Za-z0-9_])n_\d+(?!\w)/g, m => G.t(m).replace(/[&<>"']/g, c => EN[c])); };
G.th = h => h.replace(/<bdi\b[^>]*>[\s\S]*?<\/bdi>|<[^>]*>|[^<]+/g, m => m[0] !== '<' ? safe(m) : m.startsWith('<bdi') || !m.includes('aria-label="') ? m : m.replace(/aria-label="([^"]*)"/, (_, x) => `aria-label="${safe(x)}"`));
const L = G.LORE || {places:{}, creatures:{}, items:{}, loading:[], deaths:[], inn:[]};
G.lore = (kind, key) => (L[kind] && Object.hasOwn(L[kind], key) ? L[kind][key] : '');
G.quip = (kind, seed) => { const l = L[kind] || []; return l.length ? l[Math.abs(Math.floor(seed == null ? Math.random() * l.length : seed)) % l.length] : ''; };
if (typeof module !== 'undefined') module.exports = G;
}
