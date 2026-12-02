// Soccer Anatomy (bonus): which way should a corner bend?
// A corner-kick ball machine on a model pitch section fires real StatsBomb corners; every inswinger and
// outswinger lands as a dot, and a pitchside tally board grows the running average.
// node build.mjs [--light]   (all numbers read from ../results.json and ../dots.json)
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const KIT = process.env.ANATOMY_KIT; if (!KIT) throw new Error("Set ANATOMY_KIT to a checkout of github.com/wheresryan22/anatomy");
const k = await import(`${KIT}/kit/iso-kit.mjs`);
const { kitScript } = await import(`${KIT}/scripts/inline-kit.mjs`);

const HERE = dirname(fileURLToPath(import.meta.url));
const theme = process.argv.includes("--light") ? "light" : "dark";
const R = JSON.parse(readFileSync(join(HERE, "../analysis/results.json"), "utf8"));
const DOTS = JSON.parse(readFileSync(join(HERE, "../analysis/dots.json"), "utf8"));
const M = R.main_W15;
const pct = (x, d = 1) => (100 * x).toFixed(d) + "%";
const int = (x) => x.toLocaleString("en-US");
const f3 = (x) => x.toFixed(3);
const f4 = (x) => x.toFixed(4);

// ---------- world: 1 yard = S units; StatsBomb (x toward goal 0..120, y 0..80) -> world X along the goal line, Y out from it
const S = 6;
const W = (x, y, z = 0) => [(y - 40) * S, (120 - x) * S, z];
const AREA = { x0: 98.5, x1: 120.5, y0: 16, y1: 82 };
const PLATE = { x: (16 - 40) * S - 6, y: -48, w: (84 - 16) * S + 78, d: (120 - 98) * S + 48, r: 6 };
const PLATE_H = 7, FOOT_H = 4;
const WIDTH = 600, HEIGHT = 300;
const P = k.fitProjection([...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0), [PLATE.x + 20, -20, 120]], WIDTH, HEIGHT, { pad: 8, azimuth: 76, elevation: 34 });
const at = (p) => k.iso(p, P);
const Sd = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const D = (pts, style) => k.dotsSvg(pts, style);
const byDepth = (pts) => [...pts].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));
const planeOf = (y) => k.sideMatrix([0, y], 0, P, "left");
const seg = (a, b) => k.segment(a, b, P);
const poly = (pts) => k.pathOf(pts.map(at));

// ---------- base: model pitch section on a plinth ----------
function base() {
  const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -PLATE_H - FOOT_H, PLATE_H, P)}"/>`];
  for (const [x, y] of byDepth(k.corners(PLATE, 20))) {
    out.push(Sd(k.cylinder(x, y, 7, -PLATE_H - FOOT_H, 1.4, P, 28), { tone: "lo" }));
    out.push(Sd(k.cylinder(x, y, 5.2, -PLATE_H - FOOT_H + 1.4, FOOT_H - 1.4, P, 28), { tone: "mid" }));
  }
  out.push(Sd(k.slabOf(PLATE, -PLATE_H, PLATE_H, P, 6, 1.2), { tone: "mid", inner: L(k.sideSeam(PLATE, -3.5, P, 6), { tone: "faint" }) }));
  out.push(`<path class="cm-turf" d="${k.pathOf(k.roundedPlan(k.insetPlan(PLATE, 3), 6).map(([x, y]) => at([x, y, 0])), true)}"/>`);
  out.push(L(k.planOutline(k.insetPlan(PLATE, 3), 0, P, 6), { tone: "lo" }));
  // mowing stripes every 4 yards, edge to edge of the turf inset
  const stripes = [];
  for (let x = 116; x >= 100; x -= 4) stripes.push(k.lineOnTop([PLATE.x + 3, (120 - x) * S], [PLATE.x + PLATE.w - 3, (120 - x) * S], 0, P));
  out.push(L(stripes.join(""), { tone: "faint" }));
  // pitch markings
  const m = [];
  m.push(seg([PLATE.x + 3, 0, 0], W(120, 80))); // goal line to the corner
  m.push(seg(W(120, 80), [W(120, 80)[0], PLATE.y + PLATE.d - 3, 0])); // touchline
  m.push(k.onTop([W(120, 18), W(102, 18), W(102, 62), W(120, 62)].map(([x, y]) => [x, y]), 0, P));
  m.push(k.onTop([W(120, 30), W(114, 30), W(114, 50), W(120, 50)].map(([x, y]) => [x, y]), 0, P));
  const arc = []; for (let a = 0; a <= 16; a++) { const t = (Math.PI / 2) * (a / 16); arc.push([W(120, 80)[0] - Math.sin(t) * S, Math.cos(t) * S]); }
  m.push(k.onTop(arc.map(([x, y]) => [x, y]).reverse().map(([x, y], i, A) => [x, y]), 0, P));
  // penalty arc outside the box (radius 10 yd round the spot at x=108)
  const parc = []; const c = W(108, 40); const half = Math.acos(6 / 10);
  for (let a = 0; a <= 20; a++) { const t = -half + (2 * half * a) / 20; parc.push([c[0] + 10 * S * Math.sin(t), c[1] + 10 * S * Math.cos(t)]); }
  m.push(k.onTop(parc, 0, P));
  out.push(L(m.join(""), { tone: "mid", className: "cm-line" }));
  out.push(D([at(W(108, 40))], { size: 0.8, tone: "mid" }));
  // corner flag: post on the corner, small pennant
  const cf = W(120, 80);
  out.push(Sd(k.cylinder(cf[0], cf[1], 0.6, 0, 26, P, 10), { tone: "hi" }));
  out.push(`<path class="cm-flag" d="${k.pathOf([at([cf[0], cf[1], 26]), at([cf[0] - 9, cf[1] + 1, 23]), at([cf[0], cf[1], 19])], true)}"/>`);
  return out.join("");
}

// ---------- the goal ----------
function goal() {
  const out = [];
  const H = 2.67 * S, Dp = 2 * S, X0 = -4 * S, X1 = 4 * S;
  const post = (x, y, h) => Sd(k.cylinder(x, y, 0.9, 0, h, P, 12), { tone: "hi" });
  // back frame + net lines first
  out.push(Sd(k.slabOf({ x: X0 - 0.6, y: -Dp - 0.6, w: X1 - X0 + 1.2, d: 1.2, r: 0.4 }, 0, 0.8, P, 2), { tone: "lo" }));
  out.push(post(X0, -Dp, H * 0.7), post(X1, -Dp, H * 0.7));
  const net = [];
  for (let i = 1; i < 12; i++) { const x = X0 + ((X1 - X0) * i) / 12; net.push(seg([x, -Dp, 0], [x, -Dp, H * 0.7]), seg([x, -Dp, H * 0.7], [x, 0, H])); }
  for (let j = 1; j < 4; j++) { const z = (H * 0.7 * j) / 4; net.push(seg([X0, -Dp, z], [X1, -Dp, z])); }
  out.push(L(net.join(""), { tone: "faint" }));
  out.push(L(seg([X0, -Dp, H * 0.7], [X1, -Dp, H * 0.7]) + seg([X0, -Dp, H * 0.7], [X0, 0, H]) + seg([X1, -Dp, H * 0.7], [X1, 0, H]), { tone: "lo" }));
  out.push(post(X0, 0, H), post(X1, 0, H));
  out.push(Sd(k.slabOf({ x: X0 - 0.9, y: -0.9, w: X1 - X0 + 1.8, d: 1.8, r: 0.6 }, H, 1.6, P, 2), { tone: "hi" }));
  return out.join("");
}

// ---------- the tally board (the metric) ----------
const BOARD = { x0: -150, x1: -40, z0: 20, z1: 122, y: -16 };
const BAR = { base: 40, top: 92, w: 26, xIn: -128, xOut: -82 };
function board() {
  const out = [];
  const { x0, x1, z0, z1, y } = BOARD;
  // A-frame legs and tray
  for (const x of [x0 + 10, x1 - 12]) {
    out.push(Sd(k.slabOf({ x, y: y - 16, w: 2.4, d: 2.4, r: 0.4 }, 0, z0 + 10, P, 2), { tone: "lo" }));
    out.push(Sd(k.slabOf({ x, y: y - 1.6, w: 2.4, d: 2.4, r: 0.4 }, 0, z0 + 4, P, 2), { tone: "mid" }));
  }
  out.push(Sd(k.slabOf({ x: x0 + 4, y: y - 16, w: x1 - x0 - 8, d: 1.6, r: 0.4 }, z0 - 6, 1.6, P, 2), { tone: "lo" }));
  out.push(Sd(k.slabOf({ x: x0, y: y - 4, w: x1 - x0, d: 4, r: 1 }, z0, z1 - z0, P, 3, 0.6), { tone: "mid" }));
  out.push(Sd(k.slabOf({ x: x0 + 6, y, w: x1 - x0 - 12, d: 5, r: 0.6 }, z0 + 2, 2.2, P, 2), { tone: "mid" }));
  const T = (x, z, t, size, cls, anchor = "middle", extra = "") => `<text class="${cls}" x="${x}" y="${-z}" font-size="${size}" text-anchor="${anchor}"${extra}>${t}</text>`;
  const face = [];
  face.push(`<rect class="cm-boardface" x="${x0 + 3}" y="${-(z1 - 3)}" width="${x1 - x0 - 6}" height="${z1 - z0 - 6}" rx="1"/>`);
  face.push(T((x0 + x1) / 2, z1 - 12, "", 7.5, "cm-bt cm-bdim", "middle", " data-metric"));
  for (const [key, x] of [["in", BAR.xIn], ["out", BAR.xOut]]) {
    face.push(`<rect class="cm-track" x="${x}" y="${-BAR.top}" width="${BAR.w}" height="${BAR.top - BAR.base}"/>`);
    face.push(`<rect class="cm-bar-${key}" data-bar="${key}" x="${x}" y="${-BAR.base}" width="${BAR.w}" height="0"/>`);
    face.push(T(x + BAR.w / 2, BAR.base - 8, key === "in" ? "INSWING" : "OUTSWING", 6.2, "cm-bt cm-bdim"));
    face.push(T(x + BAR.w / 2, BAR.top + 3, "", 9, "cm-bt cm-bbig", "middle", ` data-val="${key}"`));
    face.push(T(x + BAR.w / 2, BAR.base - 15, "", 5.4, "cm-bt cm-bdim", "middle", ` data-n="${key}"`));
    face.push(`<rect class="cm-hit" data-pick="${key}" x="${x - 8}" y="${-(BAR.top + 14)}" width="${BAR.w + 16}" height="${BAR.top - BAR.base + 34}" fill="transparent"/>`);
  }
  face.push(`<path class="cm-rule" d="M${BAR.xIn - 4} ${-BAR.base}H${BAR.xOut + BAR.w + 4}"/>`);
  out.push(`<g transform="${planeOf(y)}">${face.join("")}</g>`);
  out.push(D([[x0 + 2.5, z1 - 2.5], [x1 - 2.5, z1 - 2.5], [x0 + 2.5, z0 + 2.5], [x1 - 2.5, z0 + 2.5]].map(([x, z]) => at([x, y, z])), { size: 0.45 }));
  return out.join("");
}

// ---------- the machine ----------
const MC = [W(120, 80)[0] + 30, -30]; // base centre, behind the goal line just outside the corner arc
const MOUTH = [MC[0] - 9, MC[1] + 7, 30];
function machine() {
  const out = [];
  const FS = 1.7;
  const [cx, cy] = MC;
  const baseP = { x: cx - 16, y: cy - 14, w: 32, d: 28, r: 3 };
  out.push(`<path class="iso-halo" d="${k.haloOf(baseP, 0, 5, P)}"/>`);
  for (const [x, y] of byDepth(k.corners(baseP, 3))) out.push(Sd(k.cylinder(x, y, 3, 0, 3, P, 16), { tone: "lo" }));
  out.push(Sd(k.slabOf(baseP, 3, 4, P, 3, 0.6), { tone: "mid" }));
  out.push(D(k.corners(baseP, 6).map(([x, y]) => at([x, y, 7])), { size: 0.45 }));
  // battery box on the base with a lead to the head
  out.push(Sd(k.slabOf({ x: cx + 4, y: cy + 2, w: 10, d: 9, r: 1 }, 7, 7, P, 2, 0.4), { tone: "lo" }));
  // mast with a height collar and knob
  out.push(Sd(k.cylinder(cx - 2, cy, 3.4, 7, 14, P, 20), { tone: "mid" }));
  out.push(Sd(k.cylinder(cx - 2, cy, 4.4, 15, 4, P, 24, 0.4), { tone: "lo" }));
  out.push(Sd(k.cylinder(cx + 3.5, cy, 1.6, 15.5, 3, P, 12), { tone: "mid" }));
  out.push(L(k.knurl(cx + 3.5, cy, 1.6, 15.8, 18.2, 8, P), { tone: "lo" }));
  // head: two flat throwing wheels either side of the ball path (side spin = bend)
  const head = { x: cx - 12, y: cy - 8, w: 20, d: 16, r: 2 };
  out.push(Sd(k.slabOf(head, 21, 4, P, 2, 0.5), { tone: "mid" }));
  out.push(Sd(k.cylinder(cx - 6, cy - 4.5, 5.2, 25, 3, P, 28, 0.4), { tone: "hi" }));
  out.push(L(k.knurl(cx - 6, cy - 4.5, 5.2, 25.3, 27.7, 18, P), { tone: "lo" }));
  out.push(Sd(k.cylinder(cx - 6, cy + 4.5, 5.2, 25, 3, P, 28, 0.4), { tone: "hi" }));
  out.push(L(k.knurl(cx - 6, cy + 4.5, 5.2, 25.3, 27.7, 18, P), { tone: "lo" }));
  out.push(Sd(k.cylinder(cx - 6, cy - 4.5, 2.4, 28, 4, P, 16), { tone: "lo" }), Sd(k.cylinder(cx - 6, cy + 4.5, 2.4, 28, 4, P, 16), { tone: "lo" }));
  out.push(D([at([cx - 6, cy - 4.5, 32]), at([cx - 6, cy + 4.5, 32])], { size: 0.5 }));
  // feed ramp from the hopper to the wheels, with two waiting balls
  out.push(Sd(k.slabOf({ x: cx - 1, y: cy - 2.5, w: 14, d: 5, r: 0.6 }, 25, 1.4, P, 2), { tone: "lo" }));
  out.push(Sd(k.slabOf({ x: cx + 10, y: cy - 8, w: 9, d: 16, r: 1.2 }, 21, 12, P, 2, 0.5), { tone: "mid" }));
  // control box on the head with a swing dial
  out.push(Sd(k.slabOf({ x: cx - 12, y: cy + 8, w: 9, d: 3, r: 0.6 }, 19, 6, P, 2), { tone: "lo" }));
  out.push(`<g data-part="dial">${D([at([cx - 9.5, cy + 11, 22])], { size: 0.9, tone: "hi" })}</g>`);
  const [ox, oy] = at([cx, cy, 0]);
  return `<g transform="translate(${ox.toFixed(1)} ${oy.toFixed(1)}) scale(${FS}) translate(${(-ox).toFixed(1)} ${(-oy).toFixed(1)})">${out.join("")}${machineBalls()}</g>`;
}
function machineBalls() {
  // the hopper's waiting balls, drawn as round balls in screen space
  const [cx, cy] = MC;
  return [[cx + 14.5, cy - 3.6, 36], [cx + 14.5, cy + 3.6, 36]].map((p) => { const [sx, sy] = at(p); return `<circle class="cm-ball" cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="${(1.6 * k.cameraOf ? 3.2 : 3.2)}"/>`; }).join("");
}

// ---------- dots ----------
function dotsPath(list) {
  // precomputed per-dot segment strings for progressive reveal
  return list.map((p) => { if (!(p[0] >= AREA.x0 && p[0] <= AREA.x1 && p[1] >= AREA.y0 && p[1] <= AREA.y1)) return ""; const [sx, sy] = at(W(p[0], p[1])); return `M${sx.toFixed(1)} ${sy.toFixed(1)}h0`; });
}
// a fixed shuffle so the reveal order is reproducible and unbiased
function shuffled(n, seed) { const a = Array.from({ length: n }, (_, i) => i); let s = seed; for (let i = n - 1; i > 0; i--) { s = (s * 1103515245 + 12345) % 2147483648; const j = s % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const ORD = { in: shuffled(DOTS.in.length, 7), out: shuffled(DOTS.out.length, 11) };
const DATA = {};
for (const key of ["in", "out"]) {
  const list = ORD[key].map((i) => DOTS[key][i]);
  DATA[key] = { seg: dotsPath(list), shot: list.map((p) => p[2]), xg: list.map((p) => p[3]), goal: list.map((p) => p[4]), land: list.map((p) => at(W(p[0], p[1]))), inArea: list.map((p) => p[0] >= AREA.x0 && p[0] <= AREA.x1 && p[1] >= AREA.y0 && p[1] <= AREA.y1 ? 1 : 0) };
}
const shown = { in: DATA.in.inArea.reduce((a, b) => a + b, 0), out: DATA.out.inArea.reduce((a, b) => a + b, 0) };

const svgBody = [base(), `<g class="cm-dots" data-dots>${["out-0", "in-0", "out-1", "in-1"].map((kk) => { const [key, s1] = kk.split("-"); return `<path class="cm-d cm-d-${key}${s1 === "1" ? " cm-shot" : ""}" data-d="${key}-${s1}" d=""/>`; }).join("")}</g>`, goal(), board(), machine(), `<g data-flight><path class="cm-trail" data-trail d=""/><ellipse class="cm-shadow" data-shadow rx="3" ry="1.4" cx="-99" cy="-99"/><circle class="cm-ball cm-live" data-ball r="3.4" cx="-99" cy="-99"/></g>`];
const svg = k.figureSvg({
  width: WIDTH, height: HEIGHT,
  label: "A corner-kick ball machine on a model pitch section beside the goal. It fires real corners from StatsBomb data, each landing as a dot in the box, inswingers and outswingers in two colours; a pitchside tally board shows the running average for each type.",
  body: svgBody,
});

// ---------- live ----------
const scaled = ([x, y]) => { const [ox, oy] = at([MC[0], MC[1], 0]); return [ox + (x - ox) * 1.7, oy + (y - oy) * 1.7]; };
const PH = { in: [0.6, 18.6], out: [20.2, 38.2], end: 40 };
const METRICS = { shot: { label: "SHOT WITHIN 15 S", max: 0.45, fmt: "pct", in: M.shot_rate.in_mean, out: M.shot_rate.out_mean }, xg: { label: "NP-xG PER CORNER", max: 0.045, fmt: "xg", in: M.np_xg.in_mean, out: M.np_xg.out_mean }, goal: { label: "GOAL WITHIN 15 S", max: 0.045, fmt: "pct", in: M.goal_rate.in_mean, out: M.goal_rate.out_mean } };
const live = `
const D = ${JSON.stringify({ in: { seg: DATA.in.seg, shot: DATA.in.shot, xg: DATA.in.xg, goal: DATA.in.goal, land: DATA.in.land.map(([x, y]) => [+x.toFixed(1), +y.toFixed(1)]) }, out: { seg: DATA.out.seg, shot: DATA.out.shot, xg: DATA.out.xg, goal: DATA.out.goal, land: DATA.out.land.map(([x, y]) => [+x.toFixed(1), +y.toFixed(1)]) } })};
const PH = ${JSON.stringify(PH)}, MET = ${JSON.stringify(METRICS)}, MOUTH = ${JSON.stringify(scaled(at(MOUTH)))}, MOUTH_FLOOR = ${JSON.stringify(scaled(at([MOUTH[0], MOUTH[1], 0])))};
const RES = ${JSON.stringify({ shot: M.shot_rate, xg: M.np_xg, goal: M.goal_rate, nIn: M.n_in, nOut: M.n_out })};
const BAR = ${JSON.stringify(BAR)};
const N = { in: D.in.shot.length, out: D.out.shot.length };
const cum = {};
for (const k of ["in", "out"]) { const c = { shot: [0], xg: [0], goal: [0] }; for (let i = 0; i < N[k]; i++) { c.shot.push(c.shot[i] + D[k].shot[i]); c.xg.push(c.xg[i] + D[k].xg[i]); c.goal.push(c.goal[i] + D[k].goal[i]); } cum[k] = c; }
// segment strings joined once; prefix lengths let a reveal be one substring
const joined = {}, offs = {};
for (const k of ["in", "out"]) for (const s of [0, 1]) { let str = "", o = [0]; for (let i = 0; i < N[k]; i++) { if (D[k].shot[i] === s) str += D[k].seg[i]; o.push(str.length); } joined[k + s] = str; offs[k + s] = o; }
const stage = document.querySelector(".iso-stage"), svg = stage.querySelector("svg"), q = (s) => svg.querySelector(s);
const readout = document.querySelector("[data-readout]"), status = document.querySelector("[data-status]");
const playBtn = document.querySelector("[data-play]"), scrub = document.querySelector("[data-scrub]"), viewBtns = [...document.querySelectorAll("[data-viewbtn]")];
const still = matchMedia("(prefers-reduced-motion: reduce)");
let t = 0, playing = false, metric = "shot", sel = null, frame = 0, last = 0, visible = false, bars = { in: 0, out: 0 };
const fmt = (v, f) => f === "pct" ? (100 * v).toFixed(1) + "%" : v.toFixed(3);
function shownN(k) { const [a, b] = PH[k]; return Math.round(Math.max(0, Math.min(1, (t - a) / (b - a))) * N[k]); }
function running(k, m) { const n = shownN(k); return n ? cum[k][m][n] / n : 0; }
function flight() {
  for (const k of ["in", "out"]) {
    const [a, b] = PH[k]; if (t < a || t > b + 0.9) continue;
    const per = 0.75, u = (t - a) / per, idx = Math.floor(u), f = u - idx;
    const n = Math.min(N[k] - 1, Math.round(((a + idx * per + per) - a) / (b - a) * N[k]));
    if (a + idx * per > b) continue;
    return { k, i: Math.max(0, n - 1), f: Math.min(1, f / 0.8) };
  }
  return null;
}
function draw() {
  for (const k of ["in", "out"]) {
    const n = shownN(k);
    for (const s of [0, 1]) q('[data-d="' + k + "-" + s + '"]').setAttribute("d", joined[k + s].slice(0, offs[k + s][n]));
  }
  svg.querySelector("[data-dots]").dataset.sel = sel || "";
  const m = MET[metric];
  q("[data-metric]").textContent = m.label;
  for (const k of ["in", "out"]) {
    const h = Math.min(1, bars[k] / m.max) * (BAR.top - BAR.base);
    const b = q('[data-bar="' + k + '"]'); b.setAttribute("height", h.toFixed(2)); b.setAttribute("y", (-(BAR.base + h)).toFixed(2));
    const n = shownN(k);
    q('[data-val="' + k + '"]').textContent = n ? fmt(running(k, metric), m.fmt) : "–";
    q('[data-n="' + k + '"]').textContent = "n " + n.toLocaleString("en-US");
    q('[data-pick="' + k + '"]').parentNode.querySelector('[data-bar="' + k + '"]').toggleAttribute("data-sel", sel === k);
  }
  // the ball in flight
  const fl = playing || (t > 0 && t < PH.end) ? flight() : null;
  const ball = q("[data-ball]"), sh = q("[data-shadow]"), tr = q("[data-trail]");
  if (fl && fl.f < 1) {
    const [x1, y1] = D[fl.k].land[fl.i], [x0, y0] = MOUTH, [fx0, fy0] = MOUTH_FLOOR, f = fl.f;
    const dx = x1 - fx0, dy = y1 - fy0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    const bend = (fl.k === "in" ? -1 : 1) * 0.16 * L;
    const pt = (s) => { const gx = fx0 + dx * s + nx * bend * 4 * s * (1 - s), gy = fy0 + dy * s + ny * bend * 4 * s * (1 - s); const lift = (fy0 - y0) * (1 - s) + 0.3 * L * 4 * s * (1 - s); return [gx, gy, gy - lift]; };
    const p = pt(f), pts = []; for (let s = 0; s <= f + 1e-6; s += 0.04) { const r = pt(s); pts.push(r[0].toFixed(1) + " " + r[2].toFixed(1)); }
    ball.setAttribute("cx", p[0].toFixed(1)); ball.setAttribute("cy", p[2].toFixed(1));
    sh.setAttribute("cx", p[0].toFixed(1)); sh.setAttribute("cy", p[1].toFixed(1));
    tr.setAttribute("d", "M" + pts.join("L")); ball.dataset.k = fl.k; tr.dataset.k = fl.k;
  } else { ball.setAttribute("cx", -99); sh.setAttribute("cx", -99); tr.setAttribute("d", ""); }
  ball.style.visibility = sh.style.visibility = fl && fl.f < 1 ? "visible" : "hidden";
  q('[data-part="dial"]').dataset.k = (fl && fl.k) || "";
  const text = say();
  if (readout.textContent !== text) readout.textContent = text;
  scrub.value = String(t.toFixed(2)); scrub.setAttribute("aria-valuetext", Math.round(t / PH.end * 100) + "%");
  playBtn.textContent = playing ? "❚❚ Pause" : "▶ Play"; playBtn.setAttribute("aria-pressed", String(playing));
  viewBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.viewbtn === metric)));
}
function say() {
  const m = MET[metric], r = RES[metric];
  const ci = (a) => (metric === "xg" ? a.map((v) => v.toFixed(4)) : a.map((v) => (100 * v).toFixed(1))).join(" to ");
  const diff = metric === "xg" ? (r.diff > 0 ? "+" : "") + r.diff.toFixed(4) : (r.diff > 0 ? "+" : "") + (100 * r.diff).toFixed(1) + " pp";
  if (sel) { const k = sel, n = shownN(k); return (k === "in" ? "Inswingers" : "Outswingers") + ": " + fmt(running(k, metric), m.fmt) + " " + m.label.toLowerCase().replace("np-xg", "np\u2011xG") + " over " + n.toLocaleString("en-US") + " of " + N[k].toLocaleString("en-US") + " corners shown. Lit dots led to a shot within 15 s."; }
  if (shownN("out") >= N.out) return "In − out, " + m.label.toLowerCase().replace("np-xg", "np\u2011xG") + ": " + diff + " (95% CI " + ci(r.diff_ci) + "), same league and side.";
  const k = shownN("out") > 0 ? "out" : "in", n = shownN(k);
  return (k === "in" ? "Inswingers" : "Outswingers") + " · " + n.toLocaleString("en-US") + " of " + N[k].toLocaleString("en-US") + " fired · running " + m.label.toLowerCase().replace("np-xg", "np\u2011xG") + " " + (n ? fmt(running(k, metric), m.fmt) : "–");
}
function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60; last = now;
  if (playing) { t = Math.min(PH.end, t + dt); if (t >= PH.end) { playing = false; document.documentElement.dataset.done = "1"; status.textContent = "All corners shown."; } }
  const calm = still.matches, e = calm ? 1 : 1 - Math.exp(-dt / 0.2);
  let settled = true;
  for (const k of ["in", "out"]) { const want = running(k, metric); bars[k] = Math.abs(want - bars[k]) < 1e-6 ? want : bars[k] + (want - bars[k]) * e; if (bars[k] !== want) settled = false; }
  draw();
  frame = visible && (playing || !settled) ? requestAnimationFrame(tick) : 0;
}
function run() { if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick); } }
function setPlaying(p) { if (p && t >= PH.end) { t = 0; delete document.documentElement.dataset.done; } playing = p; if (p) sel = null; run(); draw(); }
function pick(k) { sel = k; run(); draw(); }
function setMetric(m) { metric = m; sel = null; run(); draw(); }
playBtn.addEventListener("click", () => setPlaying(!playing));
scrub.addEventListener("input", () => { playing = false; sel = null; t = Number(scrub.value); run(); draw(); });
viewBtns.forEach((b) => b.addEventListener("click", () => setMetric(b.dataset.viewbtn)));
stage.addEventListener("click", (e) => { const h = e.target.closest("[data-pick]"); if (h) { pick(sel === h.dataset.pick ? null : h.dataset.pick); stage.focus({ preventScroll: true }); } });
stage.addEventListener("pointerover", (e) => { if (e.pointerType !== "mouse") return; const h = e.target.closest("[data-pick]"); if (h) pick(h.dataset.pick); });
stage.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse" && sel) { sel = null; run(); draw(); } });
stage.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft") { e.preventDefault(); pick("in"); }
  else if (e.key === "ArrowRight") { e.preventDefault(); pick("out"); }
  else if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); const ms = ["shot", "xg", "goal"]; const i = (ms.indexOf(metric) + (e.key === "ArrowDown" ? 1 : 2)) % 3; setMetric(ms[i]); }
  else if (e.key === " " || e.key === "Enter") { e.preventDefault(); setPlaying(!playing); }
  else if (e.key === "Escape") { sel = null; run(); draw(); }
  else if (e.key === "Home") { e.preventDefault(); playing = false; t = 0; run(); draw(); }
  else if (e.key === "End") { e.preventDefault(); playing = false; t = PH.end; run(); draw(); }
});
new IntersectionObserver((en) => { visible = en[en.length - 1].isIntersecting; if (visible) run(); }, { rootMargin: "120px 0px" }).observe(stage);
if (location.hash === "#end" || still.matches) { t = PH.end; bars = { in: running("in", metric), out: running("out", metric) }; document.documentElement.dataset.done = "1"; }
else setTimeout(() => { if (t === 0 && !playing) setPlaying(true); }, 1200);
draw();
window.__cm = { get t() { return t; }, get sel() { return sel; }, get metric() { return metric; }, get playing() { return playing; }, set: (v) => { playing = false; sel = null; t = v; run(); draw(); }, shown: shownN, running };
`;

const css = `<style>
.iso{--cm-in:#ff8a5c;--cm-out:#5cc8ff;--cm-turf:#141714;--cm-board:#e9ece8;--cm-bink:#1b1d1b;--cm-bdim:#5d625d;--cm-track:#d3d8d2}
.iso[data-theme="light"]{--cm-in:#c4441b;--cm-out:#0f6fa8;--cm-turf:#eef1ec;--cm-board:#fbfbf8;--cm-bink:#111;--cm-bdim:#666b66;--cm-track:#e3e7e1}
.cm-turf{fill:var(--cm-turf)}
.cm-d{fill:none;stroke-linecap:round;stroke-width:1.5px;opacity:.28}
.cm-shot{stroke-width:2px;opacity:.7}
.cm-d-in{stroke:var(--cm-in)}.cm-d-out{stroke:var(--cm-out)}
[data-dots][data-sel="in"] .cm-d-out,[data-dots][data-sel="out"] .cm-d-in{opacity:.04}
.cm-boardface{fill:var(--cm-board)}
.cm-bt{font-family:var(--anatomy-mono);letter-spacing:.03em}
.cm-bdim{fill:var(--cm-bdim)}.cm-bbig{fill:var(--cm-bink);font-weight:700;font-variant-numeric:tabular-nums}
.cm-track{fill:var(--cm-track)}
.cm-bar-in{fill:var(--cm-in)}.cm-bar-out{fill:var(--cm-out)}
[data-bar][data-sel]{stroke:var(--cm-bink);stroke-width:1px;vector-effect:non-scaling-stroke}
.cm-rule{fill:none;stroke:var(--cm-bink);stroke-width:.8px;vector-effect:non-scaling-stroke}
.cm-hit{cursor:pointer}
.cm-ball{fill:var(--anatomy-paper);stroke:var(--anatomy-hi);stroke-width:.7px;vector-effect:non-scaling-stroke}
.cm-live[data-k="in"]{stroke:var(--cm-in);stroke-width:1.4px}.cm-live[data-k="out"]{stroke:var(--cm-out);stroke-width:1.4px}
.cm-shadow{fill:var(--anatomy-halo);opacity:.5}
.cm-trail{fill:none;stroke-width:1px;vector-effect:non-scaling-stroke;stroke-dasharray:2 3;opacity:.8}
.cm-trail[data-k="in"]{stroke:var(--cm-in)}.cm-trail[data-k="out"]{stroke:var(--cm-out)}
[data-part="dial"][data-k="in"] circle{fill:var(--cm-in)}[data-part="dial"][data-k="out"] circle{fill:var(--cm-out)}
.cm-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.iso-stage{touch-action:pan-y}.iso-stage:focus{outline:none}.iso-stage:focus-visible{outline:1px solid var(--anatomy-muted);outline-offset:6px}
.iso-plate{padding:58px 24px 56px}
.iso-plate-corner[data-corner="title"]{white-space:normal;max-width:62%;text-align:right;line-height:1.35}
.iso-plate-corner[data-corner="hint"]{bottom:auto;top:18px}
[data-readout]{white-space:normal;max-width:100%;line-height:1.35;text-align:right}
.cm-rec .cm-controls,.cm-rec [data-corner="hint"]{display:none}
.cm-controls{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:6px 0 10px;font-family:var(--anatomy-mono);font-size:11px}
.cm-controls button{font:inherit;color:var(--anatomy-text);background:transparent;border:1px solid var(--anatomy-lo);padding:5px 10px;cursor:pointer;min-height:30px}
.cm-controls button[aria-pressed="true"]{color:var(--anatomy-strong);border-color:var(--anatomy-mid)}
.cm-controls input[type=range]{flex:1 1 120px;accent-color:var(--anatomy-hi);min-width:100px}
.cm-table{width:100%;border-collapse:collapse;font-family:var(--anatomy-mono);font-size:11px;color:var(--anatomy-text);font-variant-numeric:tabular-nums}
.cm-table th,.cm-table td{padding:4px 6px;border-bottom:1px solid var(--anatomy-faint);text-align:right}
.cm-table th:first-child,.cm-table td:first-child{text-align:left}
.cm-table th{color:var(--anatomy-muted);font-weight:400}
.cm-table tr[data-main] td{color:var(--anatomy-strong)}
.cm-sw{display:inline-block;width:8px;height:8px;margin-right:5px;vertical-align:0}
.cm-legend{font-family:var(--anatomy-mono);font-size:10.5px;color:var(--anatomy-text);margin:2px 0 6px}.cm-finding{font-size:13px;line-height:1.4;color:var(--anatomy-strong);margin:2px 0 6px}.cm-flag{fill:var(--anatomy-hi)}
.cm-note{font-family:var(--anatomy-mono);font-size:10.5px;line-height:1.45;color:var(--anatomy-muted);margin:8px 0 0}
@media (max-width:560px){.iso-plate{padding:78px 12px 92px;overflow:hidden}.iso-plate-corner[data-corner="title"]{max-width:60%}.iso-plate-corner[data-corner="hint"]{top:44px}.cm-controls input[type=range]{order:5;flex-basis:100%}.cm-table{font-size:10px}.cm-table th,.cm-table td{padding:3px 3px}}
</style>`;

const sgn = (v, d) => (v > 0 ? "+" : "") + v.toFixed(d);
const row = (name, r, kind, main) => `<tr${main ? " data-main" : ""}><td>${name}</td><td>${kind === "xg" ? f3(r.in_mean) : pct(r.in_mean)}</td><td>${kind === "xg" ? f3(r.out_mean) : pct(r.out_mean)}</td><td>${kind === "xg" ? `${sgn(r.diff, 4)} (${f4(r.diff_ci[0])} to ${f4(r.diff_ci[1])})` : `${sgn(100 * r.diff, 1)} (${(100 * r.diff_ci[0]).toFixed(1)} to ${(100 * r.diff_ci[1]).toFixed(1)})`}</td></tr>`;
const table = `<table class="cm-table"><thead><tr><th>Per corner</th><th><span class="cm-sw" style="background:var(--cm-in)"></span>In</th><th><span class="cm-sw" style="background:var(--cm-out)"></span>Out</th><th>In − out, pp or xG (95% CI)</th></tr></thead><tbody>${row("Shot ≤15 s", M.shot_rate, "pct", true)}${row("np-xG", M.np_xg, "xg")}${row("Goal ≤15 s", M.goal_rate, "pct")}</tbody></table>`;
const PL = R.by_league["Premier League"].np_xg;
const TK = R.within_taker.np_xg, TKs = R.within_taker.shot_rate;
const legend = `<p class="cm-legend"><span class="cm-sw" style="background:var(--cm-in)"></span>Inswinger <span class="cm-sw" style="background:var(--cm-out)"></span>Outswinger · each dot is where a corner ended, bright if a shot followed within 15 s</p>`;
const finding = `<p class="cm-finding">Outswingers led to more shots (${pct(M.shot_rate.out_mean, 0)} vs ${pct(M.shot_rate.in_mean, 0)}); inswingers to better ones (${f3(R.xg_per_shot.in)} vs ${f3(R.xg_per_shot.out)} xG per shot). Net xG edge to outswingers: small, league-dependent.</p>`;
const note = `<p class="cm-note">Lofted corners only, ${int(R.matches)} matches, StatsBomb open data 2015/16 PL, La Liga, Serie A, Ligue 1. Stratified by league × corner side, match-clustered bootstrap. Each taker vs himself: np-xG ${sgn(TK.diff, 4)} (${f4(TK.diff_ci[0])} to ${f4(TK.diff_ci[1])}). PL alone: ${sgn(PL.diff, 4)} (${f4(PL.diff_ci[0])} to ${f4(PL.diff_ci[1])}).</p>`;
const controls = `<div class="cm-controls"><button type="button" data-play aria-pressed="false">▶ Play</button><input type="range" data-scrub min="0" max="${PH.end}" step="0.05" value="0" aria-label="Replay position"><button type="button" data-viewbtn="shot" aria-pressed="true">Shots</button><button type="button" data-viewbtn="xg" aria-pressed="false">xG</button><button type="button" data-viewbtn="goal" aria-pressed="false">Goals</button></div>`;
const het = R.league_heterogeneity.np_xg.p;
const caption = `Every inswinging and outswinging corner in StatsBomb's 2015/16 data for the Premier League, La Liga, Serie A and Ligue 1, mirrored so each is taken from the right-hand flag (${int(M.n_in + M.n_out - shown.in - shown.out)} that ended outside the area drawn are counted but not shown). Outswingers led to a shot within 15 s on ${pct(M.shot_rate.out_mean)} of corners against ${pct(M.shot_rate.in_mean)} (difference ${(100 * M.shot_rate.diff).toFixed(1)} pp, 95% CI ${(100 * M.shot_rate.diff_ci[0]).toFixed(1)} to ${(100 * M.shot_rate.diff_ci[1]).toFixed(1)}). Inswingers' chances were better (${f3(R.xg_per_shot.in)} vs ${f3(R.xg_per_shot.out)} xG per shot), so the xG gap is small: ${f3(M.np_xg.in_mean)} vs ${f3(M.np_xg.out_mean)} per corner, inswingers about ${(100 * -M.np_xg.rel).toFixed(0)}% lower (${sgn(M.np_xg.diff, 4)}, CI ${f4(M.np_xg.diff_ci[0])} to ${f4(M.np_xg.diff_ci[1])}), roughly ${R.per_team_season.xg_gap_per_season_if_all_outswing.toFixed(1)} xG over a team's ~${Math.round(R.per_team_season.lofted_in_out_corners)} lofted corners a season. Goals (${pct(M.goal_rate.out_mean)} vs ${pct(M.goal_rate.in_mean)}) can't be separated (${(100 * M.goal_rate.diff_ci[0]).toFixed(1)} to ${sgn(100 * M.goal_rate.diff_ci[1], 1)} pp). The xG edge varies by league (p = ${het.toFixed(3)}) and disappears in the Premier League. Same answer with 10 or 20 s windows, each team or each taker against itself, adding score and venue, or clustering by team. Inswingers end in the six-yard box far more often (${pct(R.landing.in.six_yard_box_share, 0)} vs ${pct(R.landing.out.six_yard_box_share, 0)}), partly because a cut-out or claimed ball is recorded where it was stopped. Limit: teams choose the delivery, so this can't separate the swing from who attacks it and how the opponent defends, and it is 2015/16 data. The ball's curve in the replay is illustrative; landing spots are real.`;

const body = css + k.plateHtml({
  fig: "Soccer Anatomy",
  title: "Which way should a corner bend?",
  hint: "Tap a bar · ← → · ↑ ↓ metric",
  readout: "",
  keys: [{ mark: "raised", label: "Tally board: running average per corner as the machine fires real corners" }],
  caption,
  body: `<div class="iso-stage" tabindex="0" role="group" aria-label="Corner machine. Space plays or pauses, left and right pick inswing or outswing, up and down change the metric.">${svg}<span class="cm-sr" role="status" aria-live="polite" data-status></span></div>${legend}${controls}${finding}${table}${note}`,
});
const name = theme === "light" ? "../index-light.html" : "../index.html";
writeFileSync(join(HERE, name), k.pageHtml({ title: "Which way should a corner bend?", theme, body, script: kitScript() + live, width: 680 }));
console.log("wrote", name, JSON.stringify(shown));
