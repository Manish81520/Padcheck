import {
  Component,
  lazy,
  Suspense,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { layouts } from "../domain/layouts";
import { Loading } from "./Loading";
import type { LoadingStep } from "../rendering/models";
import {
  contextLost,
  loadingTimeout,
  watchLoadingTimeout,
} from "../rendering/loadingTimeout";
import { raw, set, state, tap, useSession } from "../app/session";
const createScene = () => lazy(() => import("../rendering/Scene"));
class SceneBoundary extends Component<{
  children: ReactNode;
  onError: () => void;
}> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

const positions = [
  [78, 42],
  [89, 24],
  [67, 24],
  [78, 6],
  [20, -13],
  [80, -13],
  [7, -9],
  [93, -9],
  [39, 43],
  [61, 43],
  [37, 72],
  [65, 72],
  [22, 6],
  [22, 42],
  [11, 24],
  [33, 24],
  [50, 59],
  [50, 13],
];
function FlatPad() {
  const { layout, focus, demo, stage } = useSession();
  const host = useRef<HTMLDivElement>(null);
  const xbox = layout === "xbox";
  useEffect(() => {
    const buttons = Array.from(host.current!.querySelectorAll("button"));
    let id = 0;
    function update() {
      buttons.forEach((b, i) => {
        const v = raw.keys[i] || 0;
        b.style.setProperty("--level", Math.round(v * 100) + "%");
        if (i === 10 || i === 11) {
          const offset = (i - 10) * 2;
          b.style.transform =
            "translate(" +
            (raw.axes[offset] || 0) * 25 +
            "%," +
            (raw.axes[offset + 1] || 0) * 25 +
            "%)";
        }
      });
      id = requestAnimationFrame(update);
    }
    update();
    return () => cancelAnimationFrame(id);
  }, [layout]);
  return (
    <div
      className="flatpad"
      ref={host}
      role="group"
      aria-label={layouts[layout].title + " 2D controls"}
    >
      {positions.map(([x, y], i) => {
        if (xbox && i === 10) {
          x = 22;
          y = 24;
        }
        if (xbox && i >= 12 && i <= 15) {
          x += 2;
          y += 43;
        }
        const profile = layouts[layout];
        const label = i === 16 ? profile.prompts[i] : profile.labels[i];
        const active =
          focus === i ||
          (stage === "drift" && (i === 10 || i === 11)) ||
          (stage === "trigger" && focus < 0 && (i === 6 || i === 7));
        return (
          <button
            key={i}
            aria-label={label}
            disabled={!demo || stage !== "button"}
            data-active={active}
            style={{ left: x + "%", top: y + "%" }}
            onClick={() => tap(i)}
          >
            {i >= 12 && i < 16 ? profile.prompts[i] : label}
          </button>
        );
      })}
    </div>
  );
}

export function Display() {
  const { layout, ready, stage } = useSession();
  const [attempt, retry] = useState(0);
  const [Scene, setScene] = useState(createScene);
  const [error, fail] = useState(() =>
    window.WebGL2RenderingContext ? "" : "WebGL 2 unavailable.",
  );
  const [status, update] = useState<{
    layout: typeof layout;
    step: LoadingStep;
  }>({ layout, step: { stage: 0 } });
  const shown = useRef(new Set<typeof layout>());
  const step: LoadingStep =
    status.layout === layout ? status.step : { stage: 0 };
  const loading = step.stage !== 4;
  function progress(next: LoadingStep) {
    if (state().layout !== layout) return;
    if (next.stage === 4) set({ ready: true });
    update({ layout, step: next });
  }
  useEffect(() => {
    if (error) {
      set({ ready: true });
      return;
    }
    if (!loading) {
      shown.current.add(layout);
      return;
    }
    if (step.stage === 0 || step.stage === 3)
      return watchLoadingTimeout(() => fail(loadingTimeout));
  }, [layout, error, loading, step.stage, attempt]);
  function retryScene() {
    shown.current.delete(layout);
    update({ layout, step: { stage: 0 } });
    setScene(createScene());
    fail("");
    retry((i) => i + 1);
  }
  // Restore only transient failures. A deliberate choice of 2D must stick.
  const resume = useEffectEvent(() => {
    if (!document.hidden && (error === loadingTimeout || error === contextLost))
      retryScene();
  });
  useEffect(() => {
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) resume();
    };
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("pageshow", restore);
    return () => {
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("pageshow", restore);
    };
  }, []);
  return (
    <>
      <div className={"world " + (ready ? "lit" : "")}>
        {error ? (
          <FlatPad />
        ) : (
          <SceneBoundary
            key={attempt}
            onError={() => fail("3D model unavailable.")}
          >
            <Suspense fallback={null}>
              <Scene
                layout={layout}
                onError={(message) => {
                  if (state().layout === layout) fail(message);
                }}
                onProgress={progress}
              />
            </Suspense>
          </SceneBoundary>
        )}
      </div>
      {error ? (
        <div
          className={"display-status " + (stage === "intro" ? "opening" : "")}
        >
          <span role="status">{error} Using 2D.</span>
          <button onClick={retryScene}>Retry 3D</button>
        </div>
      ) : (
        <Loading
          key={layout + attempt}
          layout={layout}
          step={step}
          cached={shown.current.has(layout)}
          onFallback={() => fail("2D selected.")}
        />
      )}
    </>
  );
}
