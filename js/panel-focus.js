// Focus management for Settings, Activities and Customize. No pointer-lock
// calls: returning to the canvas is just DOM focus.
export function createPanelFocus(panel, {close, fallback}) {
  const doc = panel.ownerDocument;
  let origin = null, entered = false;
  const available = el => !!el && el.isConnected && !el.disabled &&
    !el.closest('[hidden], [inert]') && el.getClientRects().length > 0;
  const focusable = () => Array.from(panel.querySelectorAll(
    'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]'
  )).filter(el => el.tabIndex >= 0 && available(el));

  function remember() {
    if (!entered) origin = doc.activeElement;
  }
  function enter() {
    if (entered && panel.contains(doc.activeElement) && available(doc.activeElement)) return;
    entered = true;
    const target = panel.querySelector('[role="tab"][aria-selected="true"]') || focusable()[0];
    if (available(target)) target.focus();
  }
  function restore() {
    if (!entered) return;
    entered = false;
    const target = available(origin) && origin !== doc.body && !panel.contains(origin) ? origin : fallback();
    origin = null;
    if (available(target)) target.focus();
  }

  doc.addEventListener('keydown', e => {
    if (panel.hidden || !entered) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation(); // Do not reopen Settings via the game hotkey.
      close();
      return;
    }
    if (e.key !== 'Tab') return;
    const candidates = focusable();
    const first = candidates[0], last = candidates[candidates.length - 1];
    if (!first || !last) { e.preventDefault(); return; }
    if ((!e.shiftKey && doc.activeElement === last) ||
        (e.shiftKey && doc.activeElement === first) || !panel.contains(doc.activeElement)) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  }, true);
  // Prevent script/other controls from accidentally sending focus behind the
  // visible modal while preserving the original opener for restoration.
  doc.addEventListener('focusin', e => {
    if (!panel.hidden && entered && !panel.contains(e.target)) enter();
  });
  return {remember, enter, restore};
}
