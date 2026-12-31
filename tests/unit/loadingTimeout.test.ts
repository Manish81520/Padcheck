import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { watchLoadingTimeout } from "../../src/rendering/loadingTimeout";

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal(
    "document",
    Object.assign(new EventTarget(), { hidden: false }),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function visibility(hidden: boolean) {
  Object.assign(document, { hidden });
  document.dispatchEvent(new Event("visibilitychange"));
}

it("gives a suspended load a fresh timeout when visible again", () => {
  const fail = vi.fn();
  watchLoadingTimeout(fail);
  vi.advanceTimersByTime(11000);
  visibility(true);
  vi.advanceTimersByTime(60000);
  visibility(false);
  vi.advanceTimersByTime(11000);
  expect(fail).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1000);
  expect(fail).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);
});

it("ignores an overdue tick after sleep without a visibility event", () => {
  const fail = vi.fn();
  watchLoadingTimeout(fail);
  vi.advanceTimersByTime(11000);
  vi.setSystemTime(Date.now() + 60000);
  vi.advanceTimersByTime(1000);
  expect(fail).not.toHaveBeenCalled();
  vi.advanceTimersByTime(12000);
  expect(fail).toHaveBeenCalledOnce();
});

it("does not revive a finished or superseded load on wake", () => {
  visibility(true);
  const fail = vi.fn();
  const stop = watchLoadingTimeout(fail);
  expect(vi.getTimerCount()).toBe(0);
  stop();
  visibility(false);
  vi.advanceTimersByTime(30000);
  expect(fail).not.toHaveBeenCalled();
  expect(vi.getTimerCount()).toBe(0);
});
