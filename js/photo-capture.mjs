// Capture after a rendered frame, before the browser clears the WebGL buffer.
// Nothing is uploaded or downloaded automatically: expose a local Blob URL.
export function createPhotoCapture(canvas, urls, report) {
  let pending = false, busy = false, generation = 0, url = null;
  function clear() {
    if (url) urls.revokeObjectURL(url);
    url = null;
  }
  function cancel() {
    generation++;
    pending = busy = false;
    clear();
    report('idle', null);
  }
  function request() {
    if (pending || busy) return false;
    clear();
    pending = true;
    report('pending', null);
    return true;
  }
  function afterRender() {
    if (!pending) return;
    pending = false;
    busy = true;
    const token = generation;
    function done(blob) {
      if (token !== generation) return;
      busy = false;
      if (!blob) { report('error', null); return; }
      try {
        url = urls.createObjectURL(blob);
        report('ready', url);
      } catch { report('error', null); }
    }
    try { canvas.toBlob(done, 'image/png'); }
    catch { if (token === generation) { busy = false; report('error', null); } }
  }
  return { request, afterRender, cancel };
}
