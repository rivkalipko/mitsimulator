// Automatic-activation tabs: one Tab stop, Arrow keys/Home/End select a view.
// Activation is synchronous; each view is already available locally.
export function bindPanelTabs(tablist, body, tabs, selected, onSelect) {
  const doc = tablist.ownerDocument;
  tablist.innerHTML = '';
  tablist.hidden = !tabs.length;
  if (!tabs.length) {
    body.removeAttribute('role'); body.removeAttribute('aria-labelledby');
    return;
  }
  body.setAttribute('role', 'tabpanel');
  const buttons = tabs.map((title, i) => {
    const b = doc.createElement('button');
    b.className = 'tab'; b.type = 'button'; b.id = 'panel-tab-' + i;
    b.textContent = title; b.setAttribute('role', 'tab');
    b.setAttribute('aria-controls', body.id);
    tablist.appendChild(b);
    return b;
  });
  function select(i, render) {
    buttons.forEach((b, n) => {
      b.setAttribute('aria-selected', String(i === n));
      b.tabIndex = i === n ? 0 : -1;
    });
    body.setAttribute('aria-labelledby', buttons[i].id);
    if (render) onSelect(tabs[i]);
  }
  buttons.forEach((b, i) => {
    b.onclick = () => select(i, true);
    b.onkeydown = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      let next;
      if (e.key === 'ArrowLeft') next = (i + buttons.length - 1) % buttons.length;
      else if (e.key === 'ArrowRight') next = (i + 1) % buttons.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = buttons.length - 1;
      else return;
      e.preventDefault(); e.stopPropagation();
      select(next, true); buttons[next].focus();
    };
  });
  select(Math.max(0, tabs.indexOf(selected)), false);
}
