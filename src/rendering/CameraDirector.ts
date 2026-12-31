import * as T from "three";
import gsap from "gsap";
import type { Rig } from "./rig";
import { state } from "../app/session";
const V = T.Vector3;
export class CameraDirector {
  private cameraStart = new V();
  private arc = new V();
  private offset = 0.133;
  private offsetStart = this.offset;
  private offsetEnd = this.offset;
  framing = 1.11;
  private framingStart = this.framing;
  private framingEnd = this.framing;
  focus = new V();
  start = new V();
  end = new V();
  from = new T.Quaternion();
  to = new T.Quaternion();
  progress = { t: 1 };
  distance = 36;
  private started = 0;
  transition?: gsap.core.Tween;
  move(group: T.Group, rig: Rig, cam: T.PerspectiveCamera) {
    const { focus, stage, reduced } = state();
    let x = 1.1,
      y = -0.145,
      z = -0.068,
      d = 36.6;
    if (stage === "intro") {
      x = 0.93;
      y = -0.21;
      d = 38;
    }
    if (stage === "button") {
      x = 1.025;
      y = focus >= 12 ? 0.28 : -0.32;
      z = 0.09;
      d = focus < 4 ? 12 : 16;
      if ([4, 5].includes(focus)) {
        x = 2.68;
        y = focus === 4 ? 0.25 : -0.25;
        d = 15;
      }
    } else if (stage === "rotate") {
      x = 1.17;
      d = 17;
    } else if (stage === "drift") {
      x = 1.52;
      d = rig.layout === "xbox" ? 27 : 24;
    } else if (stage === "trigger") {
      x = 3.61;
      y = focus === 6 ? 0.23 : -0.23;
      d = focus < 0 ? 27 : 17.8;
    } else if (stage === "vibrate") {
      x = 1.26;
      y = 0;
      z = 0;
    } else if (stage === "motion") {
      x = 1.5;
      y = 0;
      z = 0;
    } else if (stage === "result") {
      d = 49;
    }
    this.start.copy(this.focus);
    this.end.set(0, 0, 0);
    if (focus >= 0) this.end.copy(rig.targets[focus]);
    else if (stage === "trigger") this.end.copy(rig.both);
    else if (stage === "drift") this.end.copy(rig.drift);
    this.from.copy(group.quaternion);
    this.to.setFromEuler(new T.Euler(x, y, z, "YXZ"));
    const initial = stage === "intro";
    if (initial) {
      this.from.copy(this.to);
      cam.position.set(0, 0, 45);
    }
    this.distance = d;
    this.cameraStart.copy(cam.position);
    this.offsetStart = this.offset;
    this.offsetEnd = stage === "result" ? 0.25 : 0.133;
    this.framingStart = this.framing;
    this.framingEnd = ["intro", "connect", "result"].includes(stage)
      ? 1.11
      : 1.37;
    // Pull back on long traversals across the body. Keep adjacent buttons
    // steady and start interrupted moves at the pose currently on screen.
    const travel = this.start.distanceTo(this.end);
    const turn = this.from.angleTo(this.to);
    const lift = Math.min(6, travel * 0.24 + turn * 1.9);
    this.arc.set(
      initial ? 2.3 : (this.end.x - this.start.x) * 0.11,
      initial ? 1 : lift * 0.16,
      initial ? 0 : lift,
    );
    this.transition?.kill();
    this.progress.t = reduced ? 1 : 0;
    this.started = performance.now();
    this.transition = gsap.to(this.progress, {
      paused: true,
      t: 1,
      duration: reduced
        ? 0
        : initial
          ? 3.7
          : stage === "trigger" || stage === "vibrate"
            ? 1.65
            : Math.min(1.28, 0.78 + lift * 0.115),
      ease: "sine.inOut",
    });
  }
  update(
    cam: T.PerspectiveCamera,
    group: T.Group,
    width: number,
    height: number,
  ) {
    // Drive only this tween from elapsed time. Global GSAP lag smoothing can
    // stretch a one-second move across dozens of slow software-rendered frames.
    if (this.progress.t < 1)
      this.transition?.time((performance.now() - this.started) / 1000);
    const t = this.progress.t;
    group.quaternion.slerpQuaternions(this.from, this.to, t);
    this.focus.lerpVectors(this.start, this.end, t);
    cam.position
      .set(0, 0, this.distance)
      .lerp(this.cameraStart, 1 - t)
      .addScaledVector(this.arc, 4 * t * (1 - t));
    this.framing = T.MathUtils.lerp(this.framingStart, this.framingEnd, t);
    this.offset = T.MathUtils.lerp(this.offsetStart, this.offsetEnd, t);
    const y = height * this.offset;
    if (
      cam.view?.offsetY !== y ||
      cam.view.width !== width ||
      cam.view.height !== height
    )
      cam.setViewOffset(width, height, 0, y, width, height);
  }
}
