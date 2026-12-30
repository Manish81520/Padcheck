import { useEffect, useRef, useState } from "react";
import { layouts, type Layout } from "../domain/layouts";
import { Mark } from "../shared/Mark";
import { useSession } from "../app/session";
import type { LoadingStep } from "../rendering/models";
import "../styles/loading.css";

// Rasterize the two flowing bands only on resize. The compositor moves
// these layers while the main thread decodes the model and its textures.
function paint(canvas: HTMLCanvasElement, back: boolean) {
  const ctx = canvas.getContext("2d");
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!ctx || !w || !h) return;
  const dpr = Math.min(1.5, window.devicePixelRatio, 2048 / w);
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.scale(dpr, dpr);
  let seed = back ? 491 : 271;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const curve = (x: number, k: number) => {
    const u = (x / w - 0.5) * 2;
    return (
      h *
      (0.5 +
        Math.sin(5 * u + k * 0.37) * (0.19 + 0.038 * k) +
        0.07 * Math.sin(8 * u - 1.3 * k))
    );
  };
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 13; i++) {
    const k = (i - 6) / 7;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 3) ctx.lineTo(x, curve(x, k));
    ctx.lineWidth = i === 6 ? 1.1 : 0.65;
    ctx.strokeStyle = i === 6 ? "#ffda8d99" : "#ffae4320";
    ctx.shadowBlur = i === 6 ? 8 : 0;
    ctx.shadowColor = "#ffb548";
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  for (let i = 0; i < w * 3; i++) {
    const x = random() * w;
    const spread = random() + random() + random() - 1.5;
    const y =
      i % 6
        ? curve(x, spread * 1.5) + spread * random() * h * 0.24
        : random() * h;
    const size = 0.36 + Math.pow(random(), 6) * 1.62;
    const alpha = 0.12 + random() * 0.8;
    if (size > 1.55) {
      const glow = ctx.createRadialGradient(x, y, 0, x, y, size * 5);
      glow.addColorStop(0, "#ffc75f88");
      glow.addColorStop(1, "#ed890000");
      ctx.fillStyle = glow;
      ctx.fillRect(x - size * 5, y - size * 5, size * 10, size * 10);
    }
    ctx.globalAlpha = alpha;
    ctx.fillStyle = size > 1.15 ? "#ffe6a9" : "#e59d43";
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
  }
}
function Trails() {
  const bands = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = bands.current!;
    const observer = new ResizeObserver(() =>
      host.querySelectorAll("canvas").forEach((c, i) => paint(c, i === 1)),
    );
    observer.observe(host);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={bands} className="load-trails" aria-hidden="true">
      <canvas />
      <canvas />
    </div>
  );
}
const labels = [
  "Preparing scene",
  "Loading model",
  "Decoding textures",
  "Rendering controller",
  "Ready",
];
export function Loading({
  layout,
  step,
  cached,
  onFallback,
}: {
  layout: Layout;
  step: LoadingStep;
  cached: boolean;
  onFallback: () => void;
}) {
  const reduced = useSession((s) => s.reduced);
  const done = step.stage === 4;
  const [visible, show] = useState(!cached);
  useEffect(() => {
    if (done) {
      const exit = setTimeout(() => show(false), reduced ? 0 : 250);
      return () => clearTimeout(exit);
    }
    if (!visible) {
      const delay = setTimeout(() => show(true), 200);
      return () => clearTimeout(delay);
    }
  }, [done, visible, reduced]);
  if (!visible || (done && reduced)) return null;
  const title = layouts[layout].title;
  const label = labels[step.stage];
  const value = step.stage + (step.fraction ?? 0);
  return (
    <div
      className={"loading-scene" + (done ? " leaving" : "")}
      aria-hidden={done || undefined}
    >
      <Trails />
      <div className="load-center">
        <div className="load-emblem" aria-hidden="true">
          <Mark />
        </div>
        <div className="load-title">{title}</div>
        <div
          role="progressbar"
          aria-label={title + " 3D loading"}
          aria-valuemin={0}
          aria-valuemax={4}
          aria-valuenow={value}
          aria-valuetext={
            done ? label : `Step ${step.stage + 1} of 4, ${label}`
          }
          className="load-meter"
        >
          {[0, 1, 2, 3].map((i) => (
            <span key={i}>
              <i
                style={{
                  transform:
                    "translateX(" +
                    (Math.min(1, Math.max(0, value - i)) - 1) * 100 +
                    "%)",
                }}
              />
            </span>
          ))}
        </div>
        <div className="load-caption">
          <span role="status">
            <span className="announcement">{title} · </span>
            {label}
          </span>
          <span aria-hidden="true">
            0{Math.min(4, step.stage + 1)} <b>/</b> 04
          </span>
        </div>
        <button disabled={done} onClick={onFallback}>
          Use 2D
        </button>
      </div>
    </div>
  );
}
