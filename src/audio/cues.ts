let ctx: AudioContext | undefined;
export function audio(on: boolean) {
  if (on) {
    ctx ??= new AudioContext();
    void ctx.resume();
    cue("shimmer");
  } else void ctx?.suspend();
}
export function cue(
  id: "click" | "shimmer" | "finish" | "impact" | "sweep",
  pan = 0,
) {
  const c = ctx;
  if (!c || c.state === "suspended") return;
  const pitch = {
    click: [780, 1564],
    shimmer: [1180, 1770, 2370],
    finish: [495, 744, 990, 1487],
    impact: [91, 56],
    sweep: [260],
  }[id];
  pitch.forEach((f, i) => {
    const t = c.currentTime + i * (id === "finish" ? 0.095 : 0.019),
      duration = id === "click" ? 0.15 : id === "impact" ? 0.4 : 0.78;
    const g = c.createGain(),
      osc = c.createOscillator(),
      p = c.createStereoPanner();
    p.pan.value = pan;
    osc.frequency.value = f;
    osc.frequency.exponentialRampToValueAtTime(
      f * (id === "impact" ? 0.49 : 1.002),
      t + duration,
    );
    const v = (id === "impact" ? 0.088 : 0.028) / (i + 1);
    g.gain.setValueAtTime(0.00001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.013);
    g.gain.exponentialRampToValueAtTime(0.00001, t + duration);
    if (id === "sweep" || id === "shimmer") {
      const noise = c.createBufferSource(),
        buf = c.createBuffer(
          1,
          Math.floor(duration * c.sampleRate),
          c.sampleRate,
        ),
        data = buf.getChannelData(0);
      for (let j = 0; j < data.length; j++) data[j] = Math.random() * 2 - 1;
      noise.buffer = buf;
      const filter = c.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = id === "sweep" ? 380 : 8200;
      filter.frequency.exponentialRampToValueAtTime(
        id === "sweep" ? 2100 : 3300,
        t + duration,
      );
      noise.connect(filter).connect(g);
      noise.start(t);
    }
    if (id !== "sweep") {
      osc.connect(g);
      osc.start(t);
      osc.stop(t + duration);
    }
    g.connect(p).connect(c.destination);
  });
}
