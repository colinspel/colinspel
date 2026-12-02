"""Extract every corner kick from StatsBomb open data (2015/16 PL, La Liga, Serie A, Ligue 1)
with its swing tag and what followed. Run: python3 -I extract.py <open-data dir with matches/ and events/> <out dir>"""
import json, sys
DATA, OUT = sys.argv[1], sys.argv[2]
COMPS = {(2, 27): "Premier League", (11, 27): "La Liga", (12, 27): "Serie A", (7, 27): "Ligue 1"}
WIN = 20  # seconds kept after each corner; analysis picks 10/15/20

def secs(ts):
    h, m, s = ts.split(":"); return int(h) * 3600 + int(m) * 60 + float(s)

rows = []
for (c, s), league in COMPS.items():
    for m in json.load(open(f"{DATA}/matches/{c}/{s}.json")):
        mid = m["match_id"]
        ev = json.load(open(f"{DATA}/events/{mid}.json"))
        home = m["home_team"]["home_team_id"]
        score = {}  # goals so far by team id, updated as events pass (Shot goals and Own Goal For)
        for i, e in enumerate(ev):
            if e["period"] <= 2 and ((e["type"]["name"] == "Shot" and e["shot"]["outcome"]["name"] == "Goal") or e["type"]["name"] == "Own Goal For"):
                score[e["team"]["id"]] = score.get(e["team"]["id"], 0) + 1
            if e["type"]["name"] != "Pass" or e["pass"].get("type", {}).get("name") != "Corner" or e["period"] > 2:
                continue
            p = e["pass"]; t0 = secs(e["timestamp"]); team = e["team"]["id"]
            opp_goals = sum(v for t_, v in score.items() if t_ != team)
            r = {"match_id": mid, "league": league, "team": team, "team_name": e["team"]["name"],
                 "player": e.get("player", {}).get("id"), "home": team == home, "state": score.get(team, 0) - opp_goals,
                 "period": e["period"], "minute": e["minute"], "x": e["location"][0], "y": e["location"][1],
                 "end_x": p["end_location"][0], "end_y": p["end_location"][1],
                 "technique": p.get("technique", {}).get("name"), "height": p.get("height", {}).get("name"),
                 "body_part": p.get("body_part", {}).get("name"), "outcome": p.get("outcome", {}).get("name", "Complete"),
                 "possession": e["possession"], "shots": [], "opp_shots": []}
            for f in ev[i + 1:]:
                if f["period"] != e["period"]: break
                dt = secs(f["timestamp"]) - t0
                if dt > 60: break
                if f["type"]["name"] == "Shot":
                    sh = {"dt": dt, "xg": f["shot"].get("statsbomb_xg", 0.0), "goal": f["shot"]["outcome"]["name"] == "Goal",
                          "pen": f["shot"]["type"]["name"] == "Penalty", "same_poss": f["possession"] == e["possession"]}
                    (r["shots"] if f["team"]["id"] == team else r["opp_shots"]).append(sh)
                if f["type"]["name"] == "Own Goal For" and f["team"]["id"] == team and dt <= WIN:
                    r.setdefault("own_goal_for", dt)
            rows.append(r)
json.dump(rows, open(f"{OUT}/corners.json", "w"))
from collections import Counter
print(len(rows), Counter(r["technique"] for r in rows), Counter(r["league"] for r in rows))
