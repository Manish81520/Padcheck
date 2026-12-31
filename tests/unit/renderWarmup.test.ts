import { expect, it, vi } from "vitest";
import { RenderWarmup } from "../../src/rendering/renderWarmup";

function fixture() {
  const fence = {};
  const gl = {
    isContextLost: vi.fn(() => false),
    SYNC_GPU_COMMANDS_COMPLETE: 1,
    TIMEOUT_EXPIRED: 2,
    WAIT_FAILED: 3,
    fenceSync: vi.fn(() => fence),
    clientWaitSync: vi.fn(() => 4),
    deleteSync: vi.fn(),
    flush: vi.fn(),
  };
  const gate = new RenderWarmup(gl as unknown as WebGL2RenderingContext);
  const frame = (delta = 1 / 60, level = 2) => gate.poll(delta, false, level);
  expect(frame()).toBe("wait");
  expect(gl.fenceSync).not.toHaveBeenCalled();
  expect(frame()).toBe("wait");
  return { gl, gate, frame, fence };
}

it("requires a completed GPU frame and smooth playback after an upload stall", () => {
  const { gl, gate, frame, fence } = fixture();
  gl.clientWaitSync.mockReturnValueOnce(gl.TIMEOUT_EXPIRED);
  expect(frame()).toBe("wait");
  expect(gl.flush).toHaveBeenCalledOnce();
  expect(gl.clientWaitSync).toHaveBeenCalledWith(fence, 0, 0);
  expect(frame(0.4)).toBe("wait");
  for (let n = 0; n < 5; n++) expect(frame()).toBe("wait");
  expect(frame(0.19)).toBe("wait");
  for (let n = 0; n < 5; n++) expect(frame()).toBe("wait");
  expect(frame()).toBe("ready");
  gate.dispose();
  gate.dispose();
  expect(gl.deleteSync).toHaveBeenCalledExactlyOnceWith(fence);
});

it("does not finish while hidden or after context loss", () => {
  const { gl, gate, frame } = fixture();
  for (let n = 0; n < 6; n++) expect(frame()).toBe("wait");
  expect(gate.poll(0.02, true, 2)).toBe("wait");
  gl.isContextLost.mockReturnValueOnce(true);
  expect(frame()).toBe("wait");
  expect(frame()).toBe("wait");
  gate.dispose();
});

it("requests a lower render cost on slow devices but allows a working low tier", () => {
  for (const level of [2, 1, 0]) {
    const { frame, gate } = fixture();
    frame();
    for (let n = 0; n < 3; n++) expect(frame(0.08, level)).toBe("wait");
    expect(frame(0.08, level)).toBe(level > 0 ? "lower" : "ready");
    gate.dispose();
  }
});

it("routes failed GPU waits to recovery", () => {
  const { gl, frame, gate } = fixture();
  gl.clientWaitSync.mockReturnValueOnce(gl.WAIT_FAILED);
  expect(frame()).toBe("failed");
  gate.dispose();
});
