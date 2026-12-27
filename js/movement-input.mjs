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
