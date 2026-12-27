// Touch movement is transient except for the explicit Run button toggle.
// Pointer capture can disappear on app switches, gestures, and modal transitions.
export function releaseMovementInput(touch, keys, pressed, runToggled) {
  keys.clear();
  pressed.clear();
  touch.x = touch.y = 0;
  touch.stickId = touch.lookId = null;
  touch.jump = touch.jumpPressed = false;
  touch.run = !!runToggled;
}

export function releaseMovementPointer(touch, pointerId, runToggled) {
  const stick = touch.stickId === pointerId;
  if (stick) {
    touch.stickId = null;
    touch.x = touch.y = 0;
    touch.run = !!runToggled;
  }
  if (touch.lookId === pointerId) touch.lookId = null;
  return stick;
}

// Keyboard camera axes preserve J as the ground activity-menu shortcut.
// Return zero while a modal is open, including after a focus change.
export function keyboardLookAxes(keys, flying, invertY, blocked) {
  if (blocked) return {x:0,y:0};
  return {
    x:Number(keys.has(flying?'KeyL':'KeyO'))-Number(keys.has(flying?'KeyJ':'KeyU')),
    y:(Number(keys.has('KeyK'))-Number(keys.has('KeyI')))*(invertY?-1:1)
  };
}
export function lookVerticalDelta(delta, invertY) {
  return invertY ? -delta : delta;
}

// Pointer holds are owned by exactly one pointer. A native keyboard or
// assistive-technology click (detail 0) is independent from pointer press.
// Physical clicks are already handled on pointerdown, never a second time.
export function bindTouchButton(el, { enabled, down, up, activate = down }) {
  let owner = null;
  function release(e) {
    if (owner === null || e && e.pointerId !== owner) return;
    owner = null;
    up?.();
  }
  el.addEventListener('pointerdown', e => {
    if (owner !== null || e.button !== 0 || !enabled()) return;
    e.preventDefault();
    if (up) {
      owner = e.pointerId;
      try { el.setPointerCapture?.(owner); } catch { /* optional capture */ }
    }
    down();
  });
  for (const type of ['pointerup','pointercancel','pointerleave','lostpointercapture'])
    el.addEventListener(type, release);
  el.addEventListener('click', e => {
    if (e.detail !== 0 || owner !== null || !enabled()) return;
    activate();
  });
  return () => release();
}
