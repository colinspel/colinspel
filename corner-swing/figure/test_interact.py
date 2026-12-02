"""Interaction tests for the corner-swing figure (both themes). Exits non-zero on failure."""
import json, sys, time, pathlib
BASE = (pathlib.Path(__file__).resolve().parent.parent).as_uri()
from playwright.sync_api import sync_playwright
R = json.load(open(str(pathlib.Path(__file__).resolve().parent.parent / "analysis" / "results.json"))); M = R["main_W15"]
fails = []
def check(c, msg):
    print(("ok  " if c else "FAIL") + " " + msg)
    if not c: fails.append(msg)
def pt(pg, sel):
    return pg.evaluate("""(sel) => { const el = document.querySelector(sel); const r = el.getBoundingClientRect();
      for (let fy = 0.5; fy < 1; fy += 0.1) for (let fx = 0.5; fx < 1; fx += 0.1) for (const [x, y] of [[r.left + r.width * fx, r.top + r.height * fy], [r.left + r.width * (1 - fx), r.top + r.height * (1 - fy)]]) {
        const t = document.elementFromPoint(x, y); if (t && (t === el || el.contains(t))) return [x, y]; } return null; }""", sel)
st = lambda pg: pg.evaluate("({t: __cm.t, sel: __cm.sel, metric: __cm.metric, playing: __cm.playing, ro: document.querySelector('[data-readout]').textContent, vin: document.querySelector('[data-val=\"in\"]').textContent, vout: document.querySelector('[data-val=\"out\"]').textContent, nin: document.querySelector('[data-n=\"in\"]').textContent, nout: document.querySelector('[data-n=\"out\"]').textContent})")
fmt = {"shot": lambda v: f"{100*v:.1f}%", "xg": lambda v: f"{v:.3f}", "goal": lambda v: f"{100*v:.1f}%"}
key = {"shot": "shot_rate", "xg": "np_xg", "goal": "goal_rate"}
for page in ("index.html", "index-light.html"):
    print("==", page)
    with sync_playwright() as p:
        b = p.chromium.launch(); errs = []
        ctx = b.new_context(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(f"{BASE}/{page}#end"); pg.wait_for_timeout(600)
        s = st(pg)
        check(s["vin"] == fmt["shot"](M["shot_rate"]["in_mean"]) and s["vout"] == fmt["shot"](M["shot_rate"]["out_mean"]), f"#end board shots {s['vin']} / {s['vout']}")
        check(s["nin"] == f"n {M['n_in']:,}" and s["nout"] == f"n {M['n_out']:,}", "#end board n matches results")
        check(f"{100*M['shot_rate']['diff']:+.1f} pp" in s["ro"] and f"{100*M['shot_rate']['diff_ci'][0]:.1f}" in s["ro"], "#end readout carries stratified shot diff + CI")
        for m in ("shot", "goal", "xg"):
            q = pt(pg, f'[data-viewbtn="{m}"]'); pg.touchscreen.tap(*q); pg.wait_for_timeout(500); s = st(pg)
            r = M[key[m]]
            check(s["metric"] == m and s["vin"] == fmt[m](r["in_mean"]) and s["vout"] == fmt[m](r["out_mean"]), f"phone metric {m}: {s['vin']} / {s['vout']}")
        for k in ("in", "out"):
            q = pt(pg, f'[data-pick="{k}"]'); check(q is not None, f"phone: bar {k} reachable")
            if q:
                pg.touchscreen.tap(*q); pg.wait_for_timeout(300); s = st(pg)
                check(s["sel"] == k and ("Inswingers" if k == "in" else "Outswingers") in s["ro"], f"phone tap bar {k} selects it")
        q = pt(pg, '[data-viewbtn="shot"]'); pg.touchscreen.tap(*q); pg.wait_for_timeout(300)
        check(st(pg)["sel"] is None, "metric button resets selection")
        q = pt(pg, "[data-play]"); pg.touchscreen.tap(*q); pg.wait_for_timeout(1200); s = st(pg)
        check(s["playing"] and s["t"] < 3, f"play restarts (t={s['t']:.2f})")
        pg.touchscreen.tap(*q); pg.wait_for_timeout(200); t1 = st(pg)["t"]; pg.wait_for_timeout(500)
        check(abs(st(pg)["t"] - t1) < 1e-9, "pause holds")
        # scrub checks against running means computed in Python from dots order = page's own; check end of phases
        for tt, kk in ((18.6, "in"), (38.2, "out")):
            pg.evaluate(f"(() => {{ const r = document.querySelector('[data-scrub]'); r.value = '{tt}'; r.dispatchEvent(new Event('input', {{bubbles: true}})); }})()"); pg.wait_for_timeout(300)
            s = st(pg); n = s["nin" if kk == "in" else "nout"]
            check(n == f"n {M['n_' + kk]:,}" and s["vin" if kk == "in" else "vout"] == fmt["shot"](M["shot_rate"][kk + "_mean"]), f"scrub {tt}s: {kk} complete, {n}")
        pg.evaluate("(() => { const r = document.querySelector('[data-scrub]'); r.value = '9.6'; r.dispatchEvent(new Event('input', {bubbles: true})); })()"); pg.wait_for_timeout(300)
        s = st(pg); check(s["nout"] == "n 0" and "Inswingers" in s["ro"], f"scrub 9.6s: inswing half fired ({s['nin']})")
        ctx.close()
        pg = b.new_page(viewport={"width": 1440, "height": 1000}); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(f"{BASE}/{page}#end"); pg.wait_for_timeout(500)
        for k in ("in", "out"):
            pg.mouse.move(*pt(pg, f'[data-pick="{k}"]')); pg.wait_for_timeout(300)
            check(st(pg)["sel"] == k, f"desktop hover {k}")
        pg.mouse.move(3, 3); pg.wait_for_timeout(300); check(st(pg)["sel"] is None, "mouse leave resets")
        pg.focus(".iso-stage"); pg.keyboard.press("ArrowLeft"); pg.wait_for_timeout(100); a = st(pg)["sel"]
        pg.keyboard.press("ArrowRight"); pg.wait_for_timeout(100); b2 = st(pg)["sel"]
        pg.keyboard.press("ArrowDown"); pg.wait_for_timeout(100); m2 = st(pg)["metric"]
        check((a, b2, m2) == ("in", "out", "xg"), f"keys: {a},{b2},{m2}")
        pg.close()
        pg = b.new_page(viewport={"width": 1440, "height": 1000}); pg.on("pageerror", lambda e: errs.append(str(e)))
        t0 = time.time(); pg.goto(f"{BASE}/{page}")
        pg.wait_for_function("document.documentElement.dataset.done === '1'", timeout=150000)
        s = st(pg); check(s["vin"] == fmt["shot"](M["shot_rate"]["in_mean"]) and s["vout"] == fmt["shot"](M["shot_rate"]["out_mean"]), f"autoplay ends on full-data values in {time.time()-t0:.1f}s")
        check(not errs, f"no page errors {errs[:2]}")
        b.close()
print("FAILURES:", len(fails)); sys.exit(1 if fails else 0)
