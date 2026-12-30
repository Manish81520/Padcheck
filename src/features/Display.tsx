import {
  Component,
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { layouts } from "../domain/layouts";
import { raw, set, state, tap, useSession } from "../app/session";
const Scene = lazy(() => import("../rendering/Scene"));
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
        const label = layouts[layout].labels[i];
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
            {i < 4
              ? layouts[layout].prompts[i].split(" ")[0]
              : i >= 12 && i < 16
                ? layouts[layout].prompts[i]
                : label}
          </button>
        );
      })}
    </div>
  );
}

export function Display() {
  const { layout, ready, stage } = useSession();
  const [attempt, retry] = useState(0);
  const [error, fail] = useState(() =>
    window.WebGL2RenderingContext ? "" : "WebGL 2 unavailable.",
  );
  const [loading, load] = useState(true);
  useEffect(() => {
    if (error || !loading) return;
    const timer = setTimeout(() => fail("3D loading timed out."), 12000);
    return () => clearTimeout(timer);
  }, [layout, error, loading, attempt]);
  useEffect(() => {
    if (error) set({ ready: true });
  }, [error]);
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
                attempt={attempt}
                onLoss={() => fail("Graphics connection lost.")}
                onReady={(name) => {
                  if (state().layout === name) {
                    load(false);
                    set({ ready: true });
                  }
                }}
                onLoad={() => load(true)}
                onUnsupported={() => fail("WebGL 2 unavailable.")}
              />
            </Suspense>
          </SceneBoundary>
        )}
      </div>
      {(error || loading) && (
        <div
          className={"display-status " + (stage === "intro" ? "opening" : "")}
        >
          <span role="status">
            {error
              ? error + " Using 2D."
              : "Loading " + layouts[layout].title + "…"}
          </span>
          {error ? (
            <button
              onClick={() => {
                load(true);
                fail("");
                retry((i) => i + 1);
              }}
            >
              Retry 3D
            </button>
          ) : (
            <button onClick={() => fail("2D selected.")}>Use 2D</button>
          )}
        </div>
      )}
    </>
  );
}
