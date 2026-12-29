// The world's own names. The rules keep their original keys; everything a player reads passes through here first.
// G.t(text) renames one string. G.th(html) renames the visible text of a piece of markup, leaving tags, arguments and <bdi> alone:
// <bdi> marks what players typed (names, chat) and text that has already been renamed.
{
const G = globalThis.WI, N = G.NAMES || {}, Q = G.TITLES || {}, own = Object.hasOwn, esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const keys = Object.keys(N).sort((a, b) => b.length - a.length), re = keys.length && new RegExp(`(?<![A-Za-z])(?:${keys.map(esc).join('|')})(?![A-Za-z])`, 'g'), memo = new Map();
G.t = s => { s = String(s ?? ''); if (!re || !/[A-Za-z]/.test(s)) return s; let v = memo.get(s); if (v === undefined) { v = own(Q, s) ? Q[s] : own(N, s) ? N[s] : s.replace(re, m => N[m]); if (memo.size > 8000) memo.clear(); memo.set(s, v); } return v; };
const UN = {'&amp;':'&', '&lt;':'<', '&gt;':'>', '&quot;':'"', '&#39;':"'"}, EN = {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'};
const text = s => { const lead = s.match(/^\s*/)[0], tail = s.slice(lead.length).match(/\s*$/)[0], x = s.slice(lead.length, s.length - tail.length); if (!x) return s; const raw = x.replace(/&(amp|lt|gt|quot|#39);/g, m => UN[m]), out = G.t(raw); return out === raw ? s : lead + out.replace(/[&<>"']/g, c => EN[c]) + tail; };
G.th = h => h.replace(/<bdi\b[^>]*>[\s\S]*?<\/bdi>|<[^>]*>|[^<]+/g, m => m[0] !== '<' ? text(m) : m.startsWith('<bdi') || !m.includes('aria-label="') ? m : m.replace(/aria-label="([^"]*)"/, (_, x) => `aria-label="${text(x)}"`));
const L = G.LORE || {places:{}, creatures:{}, items:{}, loading:[], deaths:[], inn:[]};
G.lore = (kind, key) => (L[kind] && own(L[kind], key) ? L[kind][key] : '');
G.quip = (kind, seed) => { const l = L[kind] || []; return l.length ? l[Math.abs(Math.floor(seed == null ? Math.random() * l.length : seed)) % l.length] : ''; };
if (typeof module !== 'undefined') module.exports = G;
}
