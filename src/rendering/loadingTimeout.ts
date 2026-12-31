export const loadingTimeout = "3D loading timed out.";
export const contextLost = "Graphics connection lost.";

// Only count time the browser could spend loading and rendering. A laptop
// can sleep without a visibility event, then run overdue timers on wake.
export function watchLoadingTimeout(expire: () => void, limitMs = 12000) {
  let timer: number | undefined;
  function restart() {
    window.clearInterval(timer);
    if (document.hidden) return;
    let last = Date.now();
    let elapsed = 0;
    timer = window.setInterval(() => {
      const now = Date.now();
      const gap = now - last;
      last = now;
      if (document.hidden || gap > 2000 || gap < 0) {
        elapsed = 0;
        return;
      }
      elapsed += gap;
      if (elapsed >= limitMs) {
        stop();
        expire();
      }
    }, 1000);
  }
  function stop() {
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", restart);
  }
  document.addEventListener("visibilitychange", restart);
  restart();
  return stop;
}
