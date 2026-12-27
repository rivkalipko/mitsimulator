// Render less often behind menus, and keep at most one decorative frame in flight.
export const backgroundFrameInterval = (view, overlay) =>
  view === 'title' ? (overlay ? 100 : 1000 / 15) : view === 'customize' ? 1000 / 20 : 0;

export class FrameGate {
  constructor(gl) {
    this.gl = gl;
    this.pending = null;
    this.last = -Infinity;
    this.mode = '';
  }
  reset() {
    if (this.pending) this.gl.deleteSync(this.pending);
    this.pending = null;
    this.last = -Infinity;
    this.mode = '';
  }
  ready(t, view, overlay) {
    const gl = this.gl;
    if (gl.isContextLost()) return false;
    // Active gameplay follows its original uncapped render cadence.
    if (!backgroundFrameInterval(view, overlay)) { this.reset(); return true; }
    const mode = view + ':' + Boolean(overlay);
    if (mode === this.mode && t - this.last < backgroundFrameInterval(view, overlay)) return false;
    if (this.pending) {
      const status = gl.clientWaitSync(this.pending, 0, 0);
      if (status === gl.TIMEOUT_EXPIRED) return false;
      // A failed/unsupported fence must not prevent a functioning GPU from rendering.
      gl.deleteSync(this.pending);
      this.pending = null;
    }
    return true;
  }
  submitted(t, view, overlay) {
    this.last = t;
    this.mode = view + ':' + Boolean(overlay);
    const gl = this.gl;
    if (!backgroundFrameInterval(view, overlay) || gl.isContextLost() || !gl.fenceSync) return;
    this.pending = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (this.pending) gl.flush();
  }
}
