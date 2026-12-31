// useFrame runs before drawing. Fence a complete frame (including postprocessing)
// and poll it on later frames without blocking the main thread or reading pixels.
export class RenderWarmup {
  private submitted = false;
  private fence: WebGLSync | null = null;
  private stable = 0;
  private slow = 0;
  private gpuReady = false;
  constructor(private gl: WebGL2RenderingContext) {}

  poll(delta: number, hidden: boolean, quality: number) {
    const gl = this.gl;
    if (hidden || gl.isContextLost()) {
      this.stable = this.slow = 0;
      return "wait";
    }
    if (!this.submitted) {
      this.submitted = true;
      return "wait";
    }
    if (!this.gpuReady && !this.fence) {
      this.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!this.fence) return "failed";
      gl.flush();
      return "wait";
    }
    if (this.fence) {
      const result = gl.clientWaitSync(this.fence, 0, 0);
      if (result === gl.TIMEOUT_EXPIRED) return "wait";
      if (result === gl.WAIT_FAILED) return "failed";
      // Discard the interval that included shader compilation and uploads.
      this.gpuReady = true;
      this.dispose();
      return "wait";
    }
    if (delta <= 0 || delta > 1) {
      this.stable = this.slow = 0;
      return "wait";
    }
    if (delta <= 0.04) this.stable++;
    else {
      this.stable = 0;
      this.slow++;
    }
    if (this.stable >= 6) return "ready";
    // Settle expensive settings behind the loader. A slow but functioning
    // GPU must still progress at the lowest level, even on software WebGL.
    if (this.slow >= 4) return quality > 0 ? "lower" : "ready";
    return "wait";
  }

  dispose() {
    if (this.fence) this.gl.deleteSync(this.fence);
    this.fence = null;
  }
}
