// Only rendering consumes these levels. Sampling and evidence thresholds never change.
export class QualityBudget {
  level = 2;
  private elapsed = 0;
  private frames = 0;
  private healthy = 0;
  sample(delta: number, paused: boolean) {
    if (paused || delta > 1 || delta <= 0) {
      this.frames = this.elapsed = this.healthy = 0;
      return this.level;
    }
    this.frames++;
    this.elapsed += delta;
    if (this.elapsed >= 1.25) {
      const fps = this.frames / this.elapsed;
      this.frames = this.elapsed = 0;
      this.healthy = fps >= 57 ? this.healthy + 1 : 0;
      if (fps < 48) this.level = Math.max(0, this.level - 1);
      else if (this.healthy >= 6) {
        this.level = Math.min(2, this.level + 1);
        this.healthy = 0;
      }
    }
    return this.level;
  }
}
