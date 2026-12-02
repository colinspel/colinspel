"""Which way should a corner bend? Inswinging vs outswinging corners.

Data: StatsBomb open data, 2015/16 Premier League, La Liga, Serie A, Ligue 1 (1,517 matches).
Unit: a corner kick in normal time tagged Inswinging or Outswinging (Straight and untagged corners,
which are short ground passes, are excluded and counted).
Outcomes within W seconds of the kick (main W = 15; 10 and 20 as checks), counting every shot by
the corner-taking team in that span: (1) shot rate, (2) non-penalty xG per corner, (3) goal rate.
Also: opponent shot within 30 s (counter risk) and whether the delivery reached a team-mate.
Estimate: inswing minus outswing, averaged over strata (league x corner side) with weights
n_in*n_out/(n_in+n_out); check: strata = team x side (each team compared with itself).
CIs: match-clustered bootstrap, 2,000 draws, percentile 95%.
Run: python3 -I analyse.py <dir with corners.json>
"""
import json, sys, math
import numpy as np
from scipy.stats import chi2

D = sys.argv[1]
ALL = json.load(open(f"{D}/corners.json"))
RNG = np.random.default_rng(20261202)
B = 2000
LEAGUES = ["Premier League", "La Liga", "Serie A", "Ligue 1"]
C = [r for r in ALL if r["technique"] in ("Inswinging", "Outswinging")]

def outcomes(r, W=15, same_poss=False):
    sh = [s for s in r["shots"] if s["dt"] <= W and (s["same_poss"] or not same_poss)]
    np_xg = sum(s["xg"] for s in sh if not s["pen"])
    goal = any(s["goal"] for s in sh) or r.get("own_goal_for", 99) <= W
    return [1.0 if sh else 0.0, np_xg, 1.0 if goal else 0.0,
            1.0 if any(s["dt"] <= 30 for s in r["opp_shots"]) else 0.0,
            1.0 if r["outcome"] == "Complete" else 0.0]
NAMES = ["shot_rate", "np_xg", "goal_rate", "opp_shot_30s", "reached_teammate"]

match_ids = sorted({r["match_id"] for r in C})

def build(rows, stratum, W=15, same_poss=False, cluster=lambda r: r["match_id"]):
    keys = sorted({stratum(r) for r in rows}, key=str); kpos = {k: i for i, k in enumerate(keys)}
    cl = sorted({cluster(r) for r in C}); cpos = {c: i for i, c in enumerate(cl)}
    # arr[cluster, stratum, swing(0 in,1 out), stat]: count, then sums of each outcome
    arr = np.zeros((len(cl), len(keys), 2, 1 + len(NAMES)))
    for r in rows:
        o = outcomes(r, W, same_poss)
        arr[cpos[cluster(r)], kpos[stratum(r)], 0 if r["technique"] == "Inswinging" else 1] += [1] + o
    return keys, arr

def est(S):
    """S[stratum, swing, stat] -> weighted mean diff (in - out) per outcome, and pooled means."""
    n_in, n_out = S[:, 0, 0], S[:, 1, 0]
    ok = (n_in > 0) & (n_out > 0)
    w = np.where(ok, n_in * n_out / np.maximum(n_in + n_out, 1), 0)
    with np.errstate(invalid="ignore", divide="ignore"):
        m_in = S[:, 0, 1:] / n_in[:, None]; m_out = S[:, 1, 1:] / n_out[:, None]
    d = np.nansum(w[:, None] * np.where(ok[:, None], m_in - m_out, 0), 0) / w.sum()
    adj_out = np.nansum(w[:, None] * np.where(ok[:, None], m_out, 0), 0) / w.sum()
    return d, adj_out

def boot(arr):
    n = arr.shape[0]
    d0, base0 = est(arr.sum(0))
    draws = np.empty((B, len(NAMES))); rel = np.empty((B, len(NAMES)))
    for i in range(B):
        s = RNG.integers(0, n, n)
        d, b = est(arr[s].sum(0)); draws[i] = d; rel[i] = d / b
    return d0, base0, draws, rel

def ci(x): return [float(np.percentile(x, 2.5)), float(np.percentile(x, 97.5))]

def summary(arr):
    d0, b0, dr, rel = boot(arr)
    S = arr.sum((0, 1))
    out = {}
    for j, nm in enumerate(NAMES):
        out[nm] = {"in_mean": float(S[0, j + 1] / S[0, 0]), "out_mean": float(S[1, j + 1] / S[1, 0]),
                   "diff": float(d0[j]), "diff_ci": ci(dr[:, j]), "rel": float(d0[j] / b0[j]), "rel_ci": ci(rel[:, j]),
                   "p_two_sided": float(2 * min((dr[:, j] >= 0).mean(), (dr[:, j] <= 0).mean()))}
    out["n_in"], out["n_out"] = int(S[0, 0]), int(S[1, 0])
    return out, dr

side = lambda r: "left" if r["y"] < 40 else "right"
res = {"source": "StatsBomb open data, 2015/16 Premier League, La Liga, Serie A, Ligue 1 (Bundesliga excluded: open set has only Leverkusen's 34 games)",
       "corners_total": len(ALL),
       "corners_by_technique": {str(k): sum(r["technique"] == k for r in ALL) for k in ("Inswinging", "Outswinging", "Straight", None)},
       "untagged_are_ground_passes": all(r["height"] == "Ground Pass" for r in ALL if r["technique"] is None),
       "tag_consistency_foot_side": float(np.mean([(r["technique"] == "Inswinging") == ((r["body_part"] == "Right Foot") == (r["y"] < 40)) for r in C if r["body_part"] in ("Right Foot", "Left Foot")])),
       "matches": len(match_ids), "teams": len({r["team"] for r in C})}
res["by_league_counts"] = {l: {"in": sum(r["league"] == l and r["technique"] == "Inswinging" for r in C), "out": sum(r["league"] == l and r["technique"] == "Outswinging" for r in C)} for l in LEAGUES}

keys, arr = build(C, lambda r: (r["league"], side(r)))
res["main_W15"], dr_main = summary(arr)
for W in (10, 20):
    k_, a_ = build(C, lambda r: (r["league"], side(r)), W=W)
    res[f"W{W}"], _ = summary(a_)
k_, a_ = build(C, lambda r: (r["league"], side(r)), same_poss=True)
res["same_possession_only"], _ = summary(a_)
k_, a_ = build(C, lambda r: (r["team"], side(r)))
res["within_team"], _ = summary(a_)
k_, a_ = build(C, lambda r: (r["league"], side(r), "1st" if r["period"] == 1 else "2nd"))
res["strata_plus_half"], _ = summary(a_)
k_, a_ = build(C, lambda r: r["player"])
res["within_taker"], _ = summary(a_)
res["takers"] = {"total": len({r["player"] for r in C}), "both_swings": len({p for p in {r["player"] for r in C} if len({r["technique"] for r in C if r["player"] == p}) == 2})}
k_, a_ = build(C, lambda r: (r["league"], side(r), max(-1, min(1, r["state"])), r["home"]))
res["strata_plus_state_venue"], _ = summary(a_)
k_, a_ = build(C, lambda r: (r["league"], side(r)), cluster=lambda r: r["team"])
res["team_clustered_bootstrap"], _ = summary(a_)
# size in context: xG per shot, lofted in/out corners per team-season and what the gap is worth per season
for key, tech in (("in", "Inswinging"), ("out", "Outswinging")):
    rows = [outcomes(r) for r in C if r["technique"] == tech]
    shots = sum(len([x for x in r["shots"] if x["dt"] <= 15 and not x["pen"]]) for r in C if r["technique"] == tech)
    res.setdefault("xg_per_shot", {})[key] = float(sum(o[1] for o in rows) / shots)
team_seasons = len({r["team"] for r in C})
res["per_team_season"] = {"team_seasons": team_seasons, "lofted_in_out_corners": len(C) / team_seasons,
                          "xg_gap_per_season_if_all_outswing": -res["main_W15"]["np_xg"]["diff"] * len(C) / team_seasons}
res["coverage_by_league"] = {l: {"matches_in_file": {"Premier League": 380, "La Liga": 380, "Serie A": 380, "Ligue 1": 377}[l], "matches_with_corners": len({r["match_id"] for r in ALL if r["league"] == l}),
                                 "corners": sum(r["league"] == l for r in ALL),
                                 "share_in_out": sum(r["league"] == l and r["technique"] in ("Inswinging", "Outswinging") for r in ALL) / sum(r["league"] == l for r in ALL),
                                 "share_straight": sum(r["league"] == l and r["technique"] == "Straight" for r in ALL) / sum(r["league"] == l for r in ALL),
                                 "share_untagged_ground": sum(r["league"] == l and r["technique"] is None for r in ALL) / sum(r["league"] == l for r in ALL)} for l in LEAGUES}

# league subgroups + heterogeneity (np_xg and shot rate)
res["by_league"] = {}; dl = {}
for l in LEAGUES:
    k_, a_ = build([r for r in C if r["league"] == l], lambda r: (r["league"], side(r)))
    res["by_league"][l], dl[l] = summary(a_)
res["league_heterogeneity"] = {}
for j, nm in enumerate(NAMES[:3]):
    d = np.array([res["by_league"][l][nm]["diff"] for l in LEAGUES]); se = np.array([np.std(dl[l][:, j]) for l in LEAGUES])
    w = 1 / se ** 2; pooled = (w * d).sum() / w.sum(); Q = float((w * (d - pooled) ** 2).sum())
    res["league_heterogeneity"][nm] = {"Q": Q, "df": 3, "p": float(chi2.sf(Q, 3))}
# side interaction: diff(left) - diff(right), joint bootstrap
kL, aL = build(C, lambda r: (r["league"], side(r)))
left = np.array([k[1] == "left" for k in kL])
n = aL.shape[0]; dd = np.empty((B, len(NAMES)))
for i in range(B):
    s = RNG.integers(0, n, n); S = aL[s].sum(0)
    dd[i] = est(S[left])[0] - est(S[~left])[0]
e = est(aL.sum(0)[left])[0] - est(aL.sum(0)[~left])[0]
res["side_interaction_left_minus_right"] = {nm: {"est": float(e[j]), "ci": ci(dd[:, j]), "p": float(2 * min((dd[:, j] >= 0).mean(), (dd[:, j] <= 0).mean()))} for j, nm in enumerate(NAMES)}
res["by_side"] = {}
for sd in ("left", "right"):
    k_, a_ = build([r for r in C if side(r) == sd], lambda r: (r["league"], side(r)))
    res["by_side"][sd], _ = summary(a_)

# where they land (mechanism): end_x (goal line = 120) and share landing in the six-yard box
def land(rows):
    ex = np.array([r["end_x"] for r in rows]); ey = np.array([r["end_y"] for r in rows])
    six = ((ex >= 114) & (ey >= 30) & (ey <= 50)).mean()
    return {"mean_dist_from_goal_line": float(120 - ex.mean()), "six_yard_box_share": float(six), "n": len(rows)}
res["landing"] = {"in": land([r for r in C if r["technique"] == "Inswinging"]), "out": land([r for r in C if r["technique"] == "Outswinging"]),
                  "note": "StatsBomb end_location is where the pass ended, which for an incomplete pass is where it was cut out",
                  "in_completed": land([r for r in C if r["technique"] == "Inswinging" and r["outcome"] == "Complete"]),
                  "out_completed": land([r for r in C if r["technique"] == "Outswinging" and r["outcome"] == "Complete"])}

# dots for the figure: every corner landing spot, mirrored so every corner is taken from the right flag (y > 40),
# with whether it produced a shot within 15 s
dots = {"in": [], "out": []}
for r in C:
    ey = r["end_y"] if r["y"] >= 40 else 80 - r["end_y"]
    o = outcomes(r)
    dots["in" if r["technique"] == "Inswinging" else "out"].append([round(r["end_x"], 1), round(ey, 1), int(o[0]), round(o[1], 3), int(o[2])])
json.dump(dots, open(f"{D}/dots.json", "w"))

json.dump(res, open(f"{D}/results.json", "w"), indent=1)
m = res["main_W15"]
print("n in/out", m["n_in"], m["n_out"])
for nm in NAMES:
    x = m[nm]; print(f"{nm}: in {x['in_mean']:.4f} out {x['out_mean']:.4f} diff {x['diff']:+.4f} {[round(c,4) for c in x['diff_ci']]} rel {x['rel']:+.3f} {[round(c,3) for c in x['rel_ci']]} p {x['p_two_sided']:.3f}")
for k in ("W10", "W20", "same_possession_only", "within_team", "strata_plus_half", "within_taker", "strata_plus_state_venue", "team_clustered_bootstrap"):
    x = res[k]; print(k, {nm: (round(x[nm]["diff"], 4), [round(c, 4) for c in x[nm]["diff_ci"]]) for nm in NAMES[:3]})
for l in LEAGUES:
    x = res["by_league"][l]; print(l, x["n_in"], x["n_out"], {nm: (round(x[nm]["diff"], 4), [round(c, 4) for c in x[nm]["diff_ci"]]) for nm in NAMES[:3]})
print("het", res["league_heterogeneity"]); print("side int", {k: (round(v["est"], 4), round(v["p"], 3)) for k, v in res["side_interaction_left_minus_right"].items()})
print("landing", res["landing"]); print("xg/shot", res["xg_per_shot"], res["per_team_season"], res["takers"]); print(res["coverage_by_league"]); print({k: res[k] for k in ("corners_total", "corners_by_technique", "untagged_are_ground_passes", "tag_consistency_foot_side", "matches", "teams")})
