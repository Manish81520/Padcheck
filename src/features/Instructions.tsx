import { useEffect, useRef } from "react";
import { layouts, identify, type Layout } from "../domain/layouts";
import { useSession } from "../app/session";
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
} from "../app/session";
import { effects } from "../hardware/HapticManager";
import { Results } from "./Results";
export function Instructions() {
  const s = useSession(),
    { stage, phase, demo } = s,
    test = !["intro", "connect", "result"].includes(stage);
  const heading = useRef<HTMLHeadingElement>(null);
  const guideLink = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const link = guideLink.current;
    if (!link) return;
    const main = link.closest("main");
    const sync = () => {
      const scrolled = window.scrollY > 0 || (main?.scrollTop ?? 0) > 0;
      if (link.inert !== scrolled) link.inert = scrolled;
    };
    sync();
    window.addEventListener("scroll", sync, { passive: true });
    main?.addEventListener("scroll", sync, { passive: true });
    return () => {
      window.removeEventListener("scroll", sync);
      main?.removeEventListener("scroll", sync);
    };
  }, [stage]);
  useEffect(() => {
    if (stage !== "intro" && document.activeElement === document.body)
      heading.current?.focus({ preventScroll: true });
  }, [s.serial, stage]);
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
      <div className="announcement" role="status" aria-atomic="true">
        {s.title} {s.hint}
      </div>
      <section className={stage} key={s.serial}>
        {(demo || test) && (
          <small>
            {demo ? "Demo mode · " : ""}
            {layouts[s.layout].title}
          </small>
        )}
        <h1 tabIndex={-1} ref={heading}>
          {s.title}
        </h1>
        {stage === "connect" && s.unavailable ? (
          <p role="alert">
            Controller access unavailable. Try a supported browser over HTTPS or
            use demo mode.
          </p>
        ) : stage === "connect" && s.blocked && !s.pads.length ? (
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
              phase !== "playing" &&
              phase !== "invalid" && (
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
      {stage === "connect" && (
        <a
          ref={guideLink}
          className="guide-link"
          href="#guides"
          aria-label="Scroll to controller guides"
        >
          <svg
            aria-hidden="true"
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 4v16m-7-7 7 7 7-7" />
          </svg>
        </a>
      )}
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
