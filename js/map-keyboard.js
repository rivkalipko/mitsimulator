// Keyboard-only access to the same map operations as drag, wheel and click.
// Attach directly to the focusable map canvas so editing the search box and
// using the visible buttons retain their normal native key behavior.
export function bindMapKeyboard(canvas, {pan, zoom, home, mark}) {
  const keydown = event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key;
    let act = null;
    const step = event.shiftKey ? 160 : 56;
    if (key === 'ArrowLeft') act = () => pan(-step,0);
    else if (key === 'ArrowRight') act = () => pan(step,0);
    else if (key === 'ArrowUp') act = () => pan(0,-step);
    else if (key === 'ArrowDown') act = () => pan(0,step);
    else if (key === '+' || key === '=') act = () => zoom(1.5);
    else if (key === '-' || key === '−') act = () => zoom(1/1.5);
    else if (key === 'Home') act = home;
    else if (key === 'Enter' || key === ' ') act = mark;
    if (!act) return;
    event.preventDefault();
    event.stopPropagation();
    if ((key === 'Enter' || key === ' ' || key === 'Home') && event.repeat) return;
    act();
  };
  canvas.addEventListener('keydown', keydown);
  return () => canvas.removeEventListener('keydown', keydown);
}
