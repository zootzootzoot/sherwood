// Delegated events also cover new drops and items in dynamically painted sheets.
{
const G = WI, U = G.ui;
const tip = document.createElement('div');
tip.id = 'itemTip';
tip.setAttribute('role','tooltip');
tip.hidden = true;
document.body.append(tip);
const selector = '[data-preview],[data-a=item],[data-a=worn],[data-a=sheet][data-v^="book:"],[data-a=sheet][data-v^="rec:"]';
let anchor, timer;
function hide() {
  clearTimeout(timer);
  anchor?.removeAttribute('aria-describedby');
  anchor = null;
  tip.hidden = true;
}
function show(el) {
  const c = U.c;
  if (!c || (U.fighting && !el.closest('[data-inspect]')) || U.tailor || !el.isConnected || (U.sheet && !el.closest('#sheet'))) return hide();
  const {a, v, preview} = el.dataset;
  const slot = a === 'worn' ? v : null;
  const id = preview || (slot ? c.eq[slot] : a === 'item' ? v :
    v.startsWith('book:') ? v.slice(5) : G.RECIPES[+v.slice(4)]?.n);
  if (!id || !G.item(id)) return hide();
  U.put(tip, U.itemPreview(c, id, slot));
  tip.hidden = false;
  el.setAttribute('aria-describedby', tip.id);
  // Prefer the open side of the panel, then above or below on narrow screens.
  const r = el.getBoundingClientRect(), gap = 10, w = tip.offsetWidth, h = tip.offsetHeight;
  let x = r.right + gap, y = r.top;
  const panel = el.closest('#side,#sheet')?.getBoundingClientRect();
  if (panel?.left >= w + gap * 2) x = panel.left - gap - w;
  else if (x + w + gap > innerWidth) x = r.left - gap - w;
  if (x < gap) {
    x = (r.left + r.right - w) / 2;
    y = r.top > innerHeight - r.bottom ? r.top - h - gap : r.bottom + gap;
  }
  tip.style.left = Math.max(gap, Math.min(x, innerWidth - w - gap)) + 'px';
  tip.style.top = Math.max(gap, Math.min(y, innerHeight - h - gap)) + 'px';
}
function preview(ev) {
  const el = ev.target.closest(selector);
  if (!el || el === anchor) return;
  hide();
  anchor = el;
  if (ev.type === 'focusin') show(el);
  else timer = setTimeout(() => show(el), 180);
}
// Closing a sheet restores focus and exposes the item under the pointer.
// Wait for intentional movement before reopening its preview.
document.addEventListener('pointermove', ev => {
  if (ev.pointerType === 'mouse' && !ev.buttons) preview(ev);
});
document.addEventListener('pointerout', ev => {
  if (anchor?.contains(ev.target) && !anchor.contains(ev.relatedTarget)) hide();
});
let tabbing = false;
document.addEventListener('focusin', ev => {
  if (tabbing && ev.target.matches(':focus-visible')) preview(ev);
});
document.addEventListener('focusout', ev => { if (anchor === ev.target) hide(); });
document.addEventListener('keydown', ev => {
  tabbing = ev.key === 'Tab';
  if (ev.key === 'Escape' && !tip.hidden) ev.preventDefault();
  hide();
}, true);
document.addEventListener('keyup', () => { tabbing = false; }, true);
for (const event of ['pointerdown','resize','blur']) addEventListener(event, hide, true);
// Pointer entry and keyboard focus can themselves cause a panel to scroll.
addEventListener('scroll', () => {
  if (!anchor) return;
  const el = anchor;
  hide();
  if (el.matches(':hover,:focus-visible')) {
    anchor = el;
    timer = setTimeout(() => show(el), 140);
  }
}, true);
// A timer or server update may remove the trigger without a pointerout.
U.checkPreview = () => {
  if (!anchor) return;
  if ((U.fighting && !anchor.closest('[data-inspect]')) || U.tailor || (U.sheet && !anchor.closest('#sheet'))) return hide();
  if (anchor.isConnected && anchor.getClientRects().length) return;
  const previous = anchor.dataset.preview;
  hide();
  // The road HUD is replaced as combat advances, even while the pointer is still.
  if (previous && !U.sheet) {
    const next = document.querySelector('#panel [data-preview]:hover');
    if (next?.dataset.preview === previous) {
      anchor = next;
      show(next);
    }
  }
};
}
