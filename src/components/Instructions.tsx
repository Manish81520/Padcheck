import { layouts, identify, type Layout } from "../hardware/layouts";
import { useSession } from "../store/session";
import {
  answer,
  choose,
  exitTest,
  selectLayout,
  connect,
  enable,
  finishVibration,
  preview,
  retry,
  setEffect,
  skip,
  start,
  vibrate,
} from "../store/director";
import { effects } from "../hardware/HapticManager";
import { Results } from "./Results";
export function Instructions() {
  const s = useSession(),
    { stage, phase, demo } = s,
    test = !["intro", "connect", "result"].includes(stage);
  return (
    <>
      {stage === "connect" && (
        <div className="layouts" role="group" aria-label="Controller layout">
          {(Object.keys(layouts) as Layout[]).map((key) => (
            <button
              key={key}
              aria-pressed={s.layout === key}
              onClick={() => selectLayout(key)}
            >
              {layouts[key].title}
            </button>
          ))}
        </div>
      )}
      {test && (
        <button className="exit" onClick={exitTest}>
          Exit {demo ? "demo" : "test"}
        </button>
      )}
      {test && !demo && s.pads.length > 1 && (
        <select
          className="devices"
          aria-label="Switch controller"
          onChange={(e) => choose(+e.target.value)}
          value=""
        >
          <option disabled value="">
            Switch controller
          </option>
          {s.pads.map((p, i) => (
            <option key={i} value={i}>
              {i + 1} · {p}
            </option>
          ))}
        </select>
      )}
      <section className={stage} key={s.serial} aria-live="polite">
        {(demo || test) && (
          <small>
            {demo ? "Demo mode · " : ""}
            {layouts[s.layout].title}
          </small>
        )}
        <h1>{s.title}</h1>
        {stage === "connect" && s.blocked ? (
          <p>
            Nonstandard controller mapping unsupported. Try another browser or
            USB.
          </p>
        ) : stage === "connect" && s.pads.length ? (
          <p>
            {s.pads.some((x) => !identify(x))
              ? "Choose the layout above for unrecognized devices."
              : "Select a connected controller."}
          </p>
        ) : (
          s.hint && <p>{s.hint}</p>
        )}
        {stage === "connect" && (
          <>
            {s.pads.length > 0 && (
              <select
                aria-label="Choose controller"
                onChange={(e) => choose(+e.target.value)}
                defaultValue=""
              >
                <option disabled value="">
                  Choose controller
                </option>
                {s.pads.map((p, i) => (
                  <option key={i} value={i}>
                    {i + 1} · {p}
                  </option>
                ))}
              </select>
            )}
            <button className="demo" onClick={() => start()}>
              <svg viewBox="0 0 16 16" width="14" height="14">
                <path fill="currentColor" d="M3 1.8v12.4L14 8z" />
              </svg>
              Try demo mode
            </button>
          </>
        )}
        {demo && test && ["rotate", "trigger", "motion"].includes(stage) && (
          <button className="preview" onClick={preview}>
            Preview movement
          </button>
        )}
        {stage === "vibrate" && (
          <div className="row">
            {phase === "ask" ? (
              <>
                <button onClick={() => answer(true)}>Yes</button>
                <button onClick={() => answer(false)}>No</button>
              </>
            ) : (
              phase !== "playing" && (
                <>
                  <select
                    aria-label="Pattern"
                    value={s.effect}
                    onChange={(e) => setEffect(+e.target.value)}
                  >
                    {effects.map((label, i) => (
                      <option key={i} value={i}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <button onClick={vibrate}>{demo ? "Preview" : "Play"}</button>
                  {phase === "again" && (
                    <button onClick={finishVibration}>Continue</button>
                  )}
                </>
              )
            )}
          </div>
        )}
        {stage === "motion" && phase === "request" && (
          <button className="preview" onClick={enable}>
            Enable USB motion
          </button>
        )}
        {stage === "result" && <Results />}
      </section>
      {test && (
        <div className="actions">
          <button onClick={retry}>
            {phase === "playing" ? "Stop" : "Retry"}
          </button>
          <button onClick={skip}>Skip ›</button>
        </div>
      )}
      {stage === "intro" && (
        <button className="skip" onClick={() => connect()}>
          Skip intro ›
        </button>
      )}
    </>
  );
}
