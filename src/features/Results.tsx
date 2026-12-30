import { useRef } from "react";
import { connect, report, start } from "../app/session";
export function Results() {
  const dlg = useRef<HTMLDialogElement>(null!),
    r = report();
  const value = r.tests["Resting position"]?.data;
  const data =
    value && "left" in value && typeof value.left === "object"
      ? (value as import("../domain/report").DriftResult)
      : undefined;
  function download() {
    const a = document.createElement("a");
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(r, null, 2)], { type: "application/json" }),
    );
    a.href = url;
    a.download = r.simulated
      ? "Gamepad-X-Ray-demo.json"
      : "Gamepad-X-Ray-report.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <>
      <div className="summary">
        {Object.entries(r.summary).map(([key, val], i) => (
          <div key={key} style={{ animationDelay: i * 0.085 + "s" }}>
            <span>{key}</span>
            <b>
              {val === "Passed" ? "✓ " : ""}
              {val}
            </b>
          </div>
        ))}
      </div>
      <div className="row">
        <button onClick={() => dlg.current.showModal()}>
          View detailed report
        </button>
        <button onClick={download}>Download report</button>
        <button onClick={() => (r.simulated ? start() : connect())}>
          Test again
        </button>
      </div>
      <dialog ref={dlg} aria-label="Detailed report">
        <button
          className="close"
          aria-label="Close report"
          onClick={() => dlg.current.close()}
        >
          ×
        </button>
        <h2>Detailed report</h2>
        <p>{r.device}</p>
        {!r.simulated && (
          <p>
            {r.completion} · {r.outcome}
          </p>
        )}
        <p>{r.interpretation}</p>
        {!!r.unsupported.length && (
          <p>Unsupported · {r.unsupported.join(", ")}</p>
        )}
        {r.simulated ? (
          <p>
            Demo mode uses simulated input. No hardware measurements were
            recorded.
          </p>
        ) : (
          <>
            {data && (
              <>
                <h3>Estimated drift</h3>
                <p>Browser axes over 10 seconds, in normalized units.</p>
                {(["left", "right"] as const).map((k) => (
                  <div key={k}>
                    <h4>{k} stick</h4>
                    {Object.entries(data[k])
                      .filter(([a]) => a !== "attention")
                      .map(([a, v]) => (
                        <p key={a}>
                          {a.replace(/([A-Z])/g, " $1")} ·{" "}
                          {Array.isArray(v)
                            ? v.map((n) => n.toFixed(4)).join(", ")
                            : Number(v).toFixed(a === "samples" ? 0 : 4)}
                        </p>
                      ))}
                  </div>
                ))}
              </>
            )}
            {Object.entries(r.tests).map(([key, v]) => (
              <div key={key}>
                <h4>
                  {key} · {v.status}
                </h4>
                {v.quality.issue && <p>{v.quality.issue}</p>}
                {v.data != null && key !== "Resting position" && (
                  <pre>
                    {JSON.stringify(
                      v.data,
                      (_, n) => (typeof n === "number" ? +n.toFixed(4) : n),
                      2,
                    )}
                  </pre>
                )}
              </div>
            ))}
          </>
        )}
        <button onClick={download}>Download report ↓</button>
      </dialog>
    </>
  );
}
