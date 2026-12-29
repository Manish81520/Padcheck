import { useRef } from "react";
import { connect, report, download, start } from "../store/director";
export function Results() {
  const dlg = useRef<HTMLDialogElement>(null!),
    r = report();
  const data = r.tests["Resting position"]?.data as any;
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
                <p>Raw browser axes over 10 seconds, in normalized units.</p>
                {["left", "right"].map((k) => (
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
