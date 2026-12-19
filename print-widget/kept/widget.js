// 3D print countdown. Remaining time is typed in from Bambu Handy with buttons.
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o = {}) => Button({ action, args }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o })),
    quiet: (label, action, args, o = {}) => Button({ action, args }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, ...o })),
    round: (icon, label, action, args, o = {}) => Button({ action, args }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o })),
    tile: (name, o = {}) => Icon(name, { font: 20, color: accent, width: 36, height: 36, background: well, cornerRadius: 12, ...o }),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    pair: (title, line, font = 15, o = {}) => VStack({ align: "leading", spacing: font > 13 ? 6 : 4, maxWidth: "infinity", frameAlign: "leading" }, t(title, font, "semibold", o), line ? t(line, font, "regular", { color: gray, ...o }) : null),
    chip: (value, font = 15, o = {}) => t(value, font, "bold", { color: ground, background: accent, cornerRadius: 10, height: 36, padding: { horizontal: 8 }, ...o }),
    box: (o, ...kids) => VStack({ align: "leading", spacing: 6, padding: 12, background: well, cornerRadius: 16, ...o }, kids),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };

const MIN = 60000;
const S = system({ ground: { light: "#9E0117", dark: "#69040D" }, well: { light: "#810010", dark: "#4F0107" }, ink: "#FFFFFF", gray: { light: "#FFFFFFC7", dark: "#FFFFFFB8" }, accent: "#FFD57B", muted: { light: "#FFFFFFBF", dark: "#FFFFFF9E" } });
const PRESETS = [30, 60, 120, 240, 360, 480];
const clock = (ctx, ms) => { const p = {}; for (const { type, value } of formatOf("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: ctx.timeZone }).formatToParts(new Date(ms))) p[type] = value; return p.hour + ":" + p.minute; };
const hm = min => Math.floor(min / 60) + ":" + String(min % 60).padStart(2, "0");
const hms = min => Math.floor(min / 60) + ":" + String(min % 60).padStart(2, "0") + ":00";
const short = min => (min >= 60 ? Math.floor(min / 60) + " val." : "") + (min % 60 ? (min >= 60 ? " " : "") + (min % 60) + " min" : "");

const info = ctx => {
  const s = ctx.state, on = s.end > ctx.now, done = s.end > 0 && !on, total = Math.max(s.end - s.start, MIN);
  const p = on ? Math.min(Math.max((ctx.now - s.start) / total, 0), 1) : done ? 1 : 0;
  return { s, on, done, p, pct: Math.round(p * 100), endAt: on || done ? s.end : ctx.now + s.dur * MIN };
};

widget = {
  layout: 2,
  initialState: { dur: 120, start: 0, end: 0 },
  refreshMinutes: 60,
  actions: {
    go(ctx) { const s = ctx.state; if (s.end) { s.end = 0; s.start = 0; } else { s.start = ctx.now; s.end = ctx.now + s.dur * MIN; } },
    adjust(ctx, a) {
      const s = ctx.state, d = a?.min ?? 15;
      if (s.end > ctx.now) { s.end = Math.min(Math.max(s.end + d * MIN, ctx.now + MIN), ctx.now + 24 * 60 * MIN); s.dur = Math.round((s.end - s.start) / MIN); return; }
      if (s.end) { s.end = 0; s.start = 0; }
      s.dur = s.dur + d > 24 * 60 ? 30 : Math.max(s.dur + d, 15);
    },
    set(ctx, a) {
      const s = ctx.state;
      if (s.end > ctx.now) { s.end = ctx.now + a.min * MIN; s.dur = Math.round((s.end - s.start) / MIN); }
      else { s.end = 0; s.start = 0; s.dur = a.min; }
    },
  },
  timeline(ctx) {
    const s = ctx.state; if (!(s.end > ctx.now)) return [];
    const step = Math.max(5 * MIN, (s.end - s.start) / 20), out = [];
    for (let at = s.start + step; at < s.end && out.length < 24; at += step) if (at > ctx.now) out.push({ at, state: {} });
    out.push({ at: s.end + 1000, state: {} }, { at: s.end + 30 * MIN, state: {} });
    return out;
  },
  relevantNow(ctx) { const s = ctx.state; return s.end > 0 && s.end - 15 * MIN < ctx.now && ctx.now < s.end + 30 * MIN; },

  render(ctx) {
    const f = ctx.family, { s, on, done, p, pct, endAt } = info(ctx), { t, second, quiet, root, ink, gray, accent, muted, ground } = S;
    const TRACK = { color: ink, opacity: 0.25 }, fit = base => (s.dur >= 600 ? 20 : base);
    const timeText = (font, o = {}) => on
      ? Text({ timerInterval: [ctx.now, s.end], countsDown: true, font, weight: "bold", monospacedDigit: true, lineLimit: 1, accentable: true, color: ink, ...o })
      : t(done ? "Baigta" : hms(s.dur), font, "bold", { accentable: true, contentTransition: "numericText", ...o });
    const status = on ? "Liko iki pabaigos" : done ? "3D printas" : "Print trukmė";
    const endLine = on ? "Baigsis " + clock(ctx, endAt) : done ? "Baigėsi " + clock(ctx, s.end) : "Baigtųsi ~" + clock(ctx, endAt);
    const ring = (d, lw, center) => ZStack({ width: d, height: d, label: done ? "Printas baigtas" : "Atlikta " + pct + "%" },
      Circle({ stroke: TRACK, lineWidth: lw }),
      Circle({ trim: [0, Math.max(p, 0.02)], stroke: accent, lineWidth: lw, lineCap: "round", rotation: -90 }),
      center);
    const ringCenter = big => done
      ? Icon("check", { font: big ? 34 : 20, weight: "bold", color: accent })
      : VStack({ spacing: 6 }, t(pct + "%", big ? 28 : 20, "bold", { contentTransition: "numericText" }), second("atlikta", 15));
    const goBtn = (o = {}) => Button({ action: "go" }, HStack({ spacing: 6, height: 40, background: ink, clip: "capsule", padding: { horizontal: 12 }, ...o },
      Icon(on ? "stop" : done ? "arrow-counter-clockwise" : "play", { label: on ? "Stop" : done ? "Iš naujo" : "Start", font: 17, weight: "semibold", color: ground, style: "fill" }),
      o.iconOnly ? null : t(on ? "Stop" : done ? "Iš naujo" : "Start", 15, "semibold", { color: ground, padding: { trailing: 4 } })));
    const rnd = (icon, label, min) => Button({ action: "adjust", args: { min } }, Icon(icon, { label, font: 17, weight: "semibold", color: ink, width: 40, height: 40, border: { color: { color: ink, opacity: 0.3 }, width: 1 }, clip: "circle" }));
    const bar = ZStack({ height: 8, maxWidth: "infinity" }, on ? Progress({ timerInterval: [s.start, s.end], tint: accent }) : Progress({ value: p, total: 1, tint: accent }));
    const cell = (label, value) => VStack({ align: "leading", spacing: 4, maxWidth: "infinity", frameAlign: "leading" }, second(label, 13), t(value, 15, "semibold"));
    const facts = HStack({ spacing: 12, align: "top" },
      cell("Pradžia", on || done ? clock(ctx, s.start) : "—"), cell("Pabaiga", clock(ctx, endAt)), cell("Trukmė", hm(s.dur)));
    const adjustRow = HStack({ spacing: 8 }, quiet("−15 min", "adjust", { min: -15 }), quiet("+15 min", "adjust", { min: 15 }), quiet("+1 val.", "adjust", { min: 60 }), Spacer({ minLength: 0 }));
    const presetTile = min => Button({ action: "set", args: { min } }, VStack({ spacing: 0, height: 48, maxWidth: "infinity", background: S.well, cornerRadius: 14 }, t(short(min), 15, "semibold")));
    const presets = VStack({ align: "leading", spacing: 8 }, second(on ? "Liko pagal Bambu Handy" : "Greitai nustatyti", 15),
      HStack({ spacing: 8 }, PRESETS.slice(0, 3).map(presetTile)), HStack({ spacing: 8 }, PRESETS.slice(3).map(presetTile)));
    const card = { ...root, spacing: 0, align: "leading" }, gap = Spacer({ minLength: 0 }), out = { horizontal: -4, bottom: -4 };
    const top = (d, timeFont) => HStack({ spacing: 16, align: "center", height: d },
      VStack({ align: "leading", spacing: 2, maxWidth: "infinity", frameAlign: "leading" },
        second(status), timeText(timeFont, { height: timeFont * 1.2 }), t(endLine, 15, "regular", { color: done ? accent : muted, padding: { top: 4 } })),
      ring(d, 14, ringCenter(true)));
    const largeBody = d => VStack({ spacing: 16, align: "leading", maxHeight: "infinity" }, top(d, 28), bar, facts, gap,
      VStack({ spacing: 8, margin: out, align: "leading" }, adjustRow, goBtn({ maxWidth: "infinity" })));

    if (f === "small") return VStack(card,
      HStack({ spacing: 8, align: "top", maxWidth: "infinity" }, second(on ? "Liko" : done ? "3D printas" : "Trukmė", 15, { maxWidth: "infinity", frameAlign: "leading" }), ring(32, 5, null)),
      timeText(fit(28), { height: 34, padding: { top: 2 } }), gap,
      HStack({ spacing: 8, margin: out }, goBtn({ maxWidth: "infinity", iconOnly: true }), rnd("plus", "Pridėti 30 min", 30)));
    if (f === "medium") return HStack({ ...card, spacing: 16 },
      VStack({ spacing: 0, align: "leading", maxHeight: "infinity" }, second(status), timeText(fit(28), { height: 34 }), t(endLine, 15, "regular", { color: done ? accent : muted }), gap,
        HStack({ spacing: 8, margin: { leading: -4, bottom: -4 } }, goBtn({ maxWidth: "infinity", iconOnly: true }), rnd("minus", "Atimti 15 min", -15), rnd("plus", "Pridėti 15 min", 15))),
      ring(122, 12, ringCenter(false)));
    if (f === "extraWide") return HStack({ ...card, spacing: 32, align: "top" }, VStack({ spacing: 16, align: "leading", maxWidth: "infinity", maxHeight: "infinity" }, top(140, 34), bar, facts, gap),
      VStack({ spacing: 16, align: "leading", maxWidth: "infinity", maxHeight: "infinity" }, presets, gap, VStack({ spacing: 8, margin: out, align: "leading" }, adjustRow, goBtn({ maxWidth: "infinity" }))));
    if (f === "extraLarge") return VStack({ ...card, spacing: 16 }, top(130, 28), bar, facts, presets, gap,
      VStack({ spacing: 8, margin: out, align: "leading" }, adjustRow, goBtn({ maxWidth: "infinity" })));
    return VStack(card, largeBody(130));
  },
  leftOut: { small: ["set"], medium: ["set"], large: ["set"] },
  extraWide: ctx => widget.render(ctx),

  lockScreen: {
    circular: ctx => { const { on, done, pct } = info(ctx); return Gauge({ value: pct, min: 0, max: 100, label: "3D", valueLabel: done ? "✓" : on ? pct + "%" : "—", style: "circularCapacity" }); },
    rectangular: ctx => { const { s, on, done, p } = info(ctx); return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
      Text("3D printas", { font: 15, weight: "semibold", lineLimit: 1 }),
      on ? Text({ timerInterval: [ctx.now, s.end], countsDown: true, font: 15, lineLimit: 1, monospacedDigit: true }) : Text(done ? "Baigta" : "Nepaleista", { font: 15, lineLimit: 1, minScale: 0.6 }),
      on ? Progress({ timerInterval: [s.start, s.end] }) : Progress({ value: p, total: 1 })); },
    inline: ctx => { const { s, on, done } = info(ctx); return on ? HStack(Text("Printas "), Text({ timerInterval: [ctx.now, s.end], countsDown: true })) : Text(done ? "Printas baigtas" : "Printas nepaleistas"); },
  },
  control: ctx => { const { on, done, endAt } = info(ctx); return on
    ? { title: "Stop printą", value: "Iki " + clock(ctx, endAt), icon: "stop", action: "go" }
    : done ? { title: "Iš naujo", value: "Baigta", icon: "arrow-clockwise", action: "go" }
    : { title: "Start printą", value: short(ctx.state.dur), icon: "play", action: "go" }; },
};
