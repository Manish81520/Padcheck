import * as T from "three";
import gsap from "gsap";
import type { Rig } from "../components/rig";
import { state } from "../store/session";
const V = T.Vector3;
export class CameraDirector {
  path = new T.CatmullRomCurve3([new V(), new V(), new V()]);
  focus = new V();
  start = new V();
  end = new V();
  from = new T.Quaternion();
  to = new T.Quaternion();
  progress = { t: 1 };
  distance = 36;
  transition?: gsap.core.Tween;
  move(group: T.Group, rig: Rig, cam: T.PerspectiveCamera) {
    const { focus, stage, reduced } = state();
    let x = 1.04,
      y = -0.115,
      z = -0.068,
      d = 38;
    if (stage === "intro") {
      x = 0.91;
      y = -0.21;
      d = 39;
    }
    if (stage === "button") {
      x = 1.025;
      y = focus >= 12 ? 0.28 : -0.32;
      z = 0.09;
      d = focus < 4 ? 12 : 16;
      if ([4, 5].includes(focus)) {
        x = 2.48;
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
      x = 3.89;
      y = focus === 6 ? 0.23 : -0.23;
      d = focus < 0 ? 27 : 19;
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
    this.path = new T.CatmullRomCurve3([
      cam.position.clone(),
      new V(0.63, 0.35, (cam.position.z + d) * 0.505),
      new V(0, 0, d),
    ]);
    this.transition?.kill();
    this.progress.t = 0;
    this.transition = gsap.to(this.progress, {
      t: 1,
      duration: reduced
        ? 0
        : initial
          ? 3.7
          : stage === "trigger" || stage === "vibrate"
            ? 1.65
            : 1.06,
      ease: "power2.inOut",
    });
  }
  update(cam: T.PerspectiveCamera, group: T.Group) {
    const t = this.progress.t;
    group.quaternion.slerpQuaternions(this.from, this.to, t);
    this.focus.lerpVectors(this.start, this.end, t);
    cam.position.copy(this.path.getPoint(t));
  }
}
