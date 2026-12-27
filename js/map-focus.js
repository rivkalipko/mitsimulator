// Scoped focus lifecycle for the full campus map. The search input keeps
// its own text and arrow-key handling; only Tab is intercepted here.
export function createMapFocus(map, canvas, {fallback, touchActive}) {
  const doc = map.ownerDocument;
  let opener = null, entered = false;
  const available = el => !!el && el.isConnected && !el.disabled &&
    !el.closest('[hidden], [inert]') && el.getClientRects().length > 0;
  const focusable = () => Array.from(map.querySelectorAll(
    'button:not([disabled]), a[href], input:not([disabled]), [tabindex]'
  )).filter(el => el.tabIndex >= 0 && available(el));
  const focusCanvas = () => {
    if (available(canvas)) canvas.focus({preventScroll:true});
  };
  function remember() {
    if (!entered) opener = doc.activeElement;
  }
  function enter() {
    entered = true;
    if (!touchActive()) focusCanvas();
  }
  function returnToMap() {
    if (entered && !touchActive()) focusCanvas();
  }
  function restore() {
    if (!entered) return;
    entered = false;
    const origin = opener;
    opener = null;
    if (touchActive()) return;
    const target = available(origin) && origin !== doc.body && !map.contains(origin) ? origin : fallback();
    if (available(target)) target.focus({preventScroll:true});
  }
  doc.addEventListener('keydown', event => {
    if (map.hidden || !entered || event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return;
    const items = focusable(), first = items[0], last = items[items.length-1], active = doc.activeElement;
    if (!first) { event.preventDefault(); return; }
    if (!map.contains(active) || !items.includes(active) || (!event.shiftKey && active === last) || (event.shiftKey && active === first)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus({preventScroll:true});
    }
  }, true);
  // Do not re-open the mobile keyboard by forcing focus after touch.
  doc.addEventListener('focusin', event => {
    if (entered && !map.hidden && !touchActive() && !map.contains(event.target)) focusCanvas();
  });
  return {remember, enter, restore, returnToMap};
}
