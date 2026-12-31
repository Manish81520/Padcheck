// Only request WebGL renders. Hardware polling has its own animation loop.
const idleInterval = 1000 / 30;

export class FramePacer {
  private pending: number | null = null;
  private deadline = 0;
  private activeUntil = 0;
  private continuous = false;
  visible = true;

  constructor(private invalidate: () => void) {}

  private idleTick = (now: number) => {
    this.pending = null;
    if (document.hidden || !this.visible) return;
    if (now + 0.5 < this.deadline) {
      this.pending = requestAnimationFrame(this.idleTick);
      return;
    }
    // Keep the target aligned across 60/90/120/144 Hz screens. Never catch
    // up by rendering a backlog after a stall or tab suspension.
    this.deadline += idleInterval;
    if (this.deadline <= now) this.deadline = now + idleInterval;
    this.invalidate();
  };

  stop() {
    if (this.pending !== null) cancelAnimationFrame(this.pending);
    this.pending = null;
    this.deadline = 0;
    this.continuous = false;
  }

  wake() {
    this.activeUntil = performance.now() + 1200;
    if (this.continuous || document.hidden) return;
    this.stop();
    this.invalidate();
  }

  // Called from useFrame. Only consecutive, unthrottled frames can measure
  // rendering performance. An intentional 30 FPS cap must never lower DPR.
  next(settledConnection: boolean, reduced: boolean) {
    if (document.hidden || (settledConnection && !this.visible)) {
      this.stop();
      return false;
    }
    if (!settledConnection || performance.now() < this.activeUntil) {
      const measure = this.continuous;
      if (this.pending !== null) this.stop();
      this.continuous = true;
      this.invalidate();
      return measure;
    }
    this.continuous = false;
    if (!reduced && this.pending === null)
      this.pending = requestAnimationFrame(this.idleTick);
    return false;
  }
}
