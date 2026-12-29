import { createRoot } from "react-dom/client";
import { useEffect, Suspense, lazy } from "react";
const Scene = lazy(() => import("./components/Scene"));
import { useSession, set } from "./store/session";
import "@fontsource-variable/inter";
import "./style.css";
import { run, connect } from "./store/director";
import { audio } from "./audio/cues";
import { Instructions } from "./components/Instructions";
function App() {
  const s = useSession(),
    intro = s.stage === "intro";
  useEffect(run, []);
  useEffect(() => {
    if (intro && s.ready) {
      const t = setTimeout(() => connect(), s.reduced ? 40 : 4200);
      return () => clearTimeout(t);
    }
  }, [intro, s.ready, s.reduced]);
  return (
    <main
      className={intro ? "intro" : s.stage === "connect" ? "home" : "testing"}
    >
      <div className={"world " + (s.ready ? "lit" : "")}>
        <Suspense fallback={null}>
          <Scene />
        </Suspense>
      </div>
      <header>
        <div className="brand">
          <svg
            width="33"
            height="33"
            viewBox="0 0 32 32"
            fill="none"
            stroke="#f7d794"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M4 27V13a9 9 0 1 1 9 9h-2" />
            <path d="m11 13 5 5L29 5" />
          </svg>
          PadCheck
        </div>
        <div className="tools">
          <button
            aria-label="Toggle sound"
            aria-pressed={s.sound}
            onClick={() => {
              audio(!s.sound);
              set({ sound: !s.sound });
            }}
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            >
              {[5, 12, 18, 10, 5].map((h, i) => (
                <path
                  key={i}
                  d={"M" + (4 + i * 4) + " " + (12 - h / 2) + "v" + h}
                />
              ))}
              {!s.sound && <path d="M2 22 22 2" stroke="#f7d794" />}
            </svg>
          </button>
          <button
            aria-label="Fullscreen"
            onClick={() =>
              document.fullscreenElement
                ? document.exitFullscreen()
                : document.documentElement.requestFullscreen()
            }
          >
            <svg
              width="19"
              height="19"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
            >
              <path d="M1 7V1h6m6 0h6v6m0 6v6h-6m-6 0H1v-6" />
            </svg>
          </button>
        </div>
      </header>
      <Instructions />
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
