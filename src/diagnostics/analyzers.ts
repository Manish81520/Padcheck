export const limits = {
  mean: 0.065,
  peak: 0.12,
  noise: 0.028,
  radius: 0.76,
  sectors: 24,
  required: 22,
  press: 0.95,
  release: 0.06,
};
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
const deviation = (a: number[]) =>
  Math.sqrt(Math.max(0, mean(a.map((v) => v * v)) - mean(a) ** 2));
export class Circle {
  sectors = new Set<number>();
  peaks = Array<number>(limits.sectors).fill(0);
  add(x: number, y: number) {
    const r = Math.hypot(x, y),
      i = Math.floor(
        ((Math.atan2(y, x) / (2 * Math.PI) + 1) % 1) * limits.sectors,
      );
    this.peaks[i] = Math.max(this.peaks[i], r);
    if (r >= limits.radius) this.sectors.add(i);
    return this.sectors.size >= limits.required;
  }
  get mask() {
    return Array.from(this.sectors).reduce((m, i) => m | (1 << i), 0);
  }
}
export function drift(pairs: number[][], config = limits) {
  if (pairs.length < 2) throw Error("Insufficient samples");
  const x = pairs.map((p) => p[0]),
    y = pairs.map((p) => p[1]),
    r = pairs.map(([a, b]) => Math.hypot(a, b));
  const meanRadius = mean(r),
    peak = Math.max(...r),
    axisNoise = [deviation(x), deviation(y)];
  return {
    samples: r.length,
    center: [mean(x), mean(y)],
    centerOffset: Math.hypot(mean(x), mean(y)),
    meanRadius,
    peak,
    axisNoise,
    radialDeviation: deviation(r),
    attention:
      peak > config.peak ||
      meanRadius > config.mean ||
      Math.max(...axisNoise) > config.noise,
  };
}
export class Trigger {
  minimum = 1;
  maximum = 0;
  releases: number[] = [];
  armed = false;
  add(value: number) {
    this.minimum = Math.min(this.minimum, value);
    this.maximum = Math.max(this.maximum, value);
    if (value >= limits.press) this.armed = true;
    else if (this.armed && value <= limits.release) {
      this.releases.push(value);
      this.armed = false;
      return true;
    }
    return false;
  }
  result() {
    return {
      minimum: this.minimum,
      maximum: this.maximum,
      releases: this.releases,
      releaseDeviation:
        this.releases.length >= 2 ? deviation(this.releases) : null,
    };
  }
}
export class Press {
  ready = false;
  down = false;
  add(v: number) {
    if (v <= 0.15) {
      this.ready = true;
      if (this.down) {
        this.down = false;
        return true;
      }
    }
    if (this.ready && v >= 0.6) this.down = true;
    return false;
  }
}
export type Status =
  | "Passed"
  | "Needs attention"
  | "Failed"
  | "Skipped"
  | "Unsupported"
  | "Not tested";
export function aggregate(a: Status[]): Status {
  return (
    (
      [
        "Failed",
        "Needs attention",
        "Skipped",
        "Not tested",
        "Passed",
        "Unsupported",
      ] as Status[]
    ).find((k) => a.includes(k)) ?? "Not tested"
  );
}
