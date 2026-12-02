# Which way should a corner bend?

**Soccer Anatomy** · inswinging vs outswinging corners in four of Europe's top leagues

[▶ Open the interactive figure](https://htmlpreview.github.io/?https://github.com/colinspel/colinspel/blob/main/corner-swing/index.html) · [light version](https://htmlpreview.github.io/?https://github.com/colinspel/colinspel/blob/main/corner-swing/index-light.html) · [45 s video](media/corner-swing.mp4)

![A corner-kick ball machine fires every corner in the data; each dot is where it ended](media/corner-swing.png)

## The answer

**Outswingers lead to more shots; inswingers lead to better ones. Net, outswingers create slightly more, and the edge depends on the league.**

Across 11,886 lofted corners (6,091 inswinging, 5,795 outswinging) in StatsBomb's 2015/16 data for the Premier League, La Liga, Serie A and Ligue 1:

- Outswingers led to a shot within 15 seconds on **39.0%** of corners, inswingers on **26.2%**: a gap of -13.0 pp (95% CI -14.7 to -11.3).
- Inswinger shots were better: 0.108 xG per shot against 0.081.
- Per corner, that nets out to 0.035 non-penalty xG for outswingers and 0.031 for inswingers: inswingers about 12% lower (-0.0041, CI -0.0073 to -0.0009). Over a team's ~149 lofted corners a season that is about 0.6 xG.
- Goals (3.5% vs 3.1%) are too rare to separate: -0.5 pp (95% CI -1.2 to 0.1).
- The xG edge is league-dependent (heterogeneity p = 0.011) and disappears in the Premier League (+0.0053, CI -0.0012 to 0.0122), where outswingers still led to more shots.

| Per corner | Inswing | Outswing | In − out (95% CI) |
|---|---|---|---|
| Shot within 15 s | 26.2% | 39.0% | -13.0 pp (-14.7 to -11.3) |
| Non-penalty xG per corner | 0.031 | 0.035 | -0.0041 (-0.0073 to -0.0009) |
| Goal within 15 s | 3.1% | 3.5% | -0.5 pp (-1.2 to 0.1) |
| xG per shot | 0.108 | 0.081 | |
| Delivery reached a team-mate | 22.2% | 37.7% | -15.8 pp (-17.4 to -14.1) |
| Opponent shot within 30 s | 2.5% | 2.3% | +0.3 pp (-0.3 to 1.0) |

## Method

- **Data:** StatsBomb open data, 2015/16 Premier League, La Liga, Serie A, Ligue 1: 1,517 matches (Ligue 1 has 377 of 380 in the open set). Bundesliga 2015/16 is left out because the open set holds only Leverkusen's 34 games.
- **Unit:** a corner in normal time tagged `Inswinging` or `Outswinging`, i.e. lofted corners. Left out: 881 `Straight` corners and 2,708 untagged ones, every one of them a ground pass (mostly short corners). The tag agrees with taker foot and corner side in 99.3% of cases.
- **Outcomes:** any shot by the corner-taking team within 15 s of the kick (non-penalty xG summed; goals include own goals; no penalty fell inside the window), whether the delivery reached a team-mate, and an opponent shot within 30 s.
- **Estimate:** inswing minus outswing inside strata of league × corner side (left or right flag), weighted by n_in·n_out/(n_in+n_out).
- **Uncertainty:** match-clustered bootstrap, 2,000 draws, percentile 95% CIs. League heterogeneity: Cochran's Q on the four league estimates. Left vs right corners: joint bootstrap of the difference (no significant difference, all p ≥ 0.19).

### Robustness

| Version | Shot rate in − out | np-xG in − out (95% CI) |
|---|---|---|
| Main: 15 s window, strata league × side, match-clustered | -13.0 pp (-14.7 to -11.3) | -0.0041 (-0.0073 to -0.0009) |
| 10 s window | -12.5 pp (-14.2 to -10.8) | -0.0039 (-0.0071 to -0.0010) |
| 20 s window | -12.5 pp (-14.4 to -10.8) | -0.0035 (-0.0068 to -0.0002) |
| Same possession only | -13.0 pp (-14.8 to -11.3) | -0.0040 (-0.0071 to -0.0010) |
| Each team against itself (team × side) | -12.9 pp (-14.9 to -10.9) | -0.0040 (-0.0079 to -0.0003) |
| Each taker against himself (439 of 675 takers used both) | -12.7 pp (-14.5 to -10.8) | -0.0038 (-0.0073 to -0.0003) |
| Strata + score state + home/away | -13.0 pp (-14.8 to -11.3) | -0.0042 (-0.0075 to -0.0012) |
| Strata + half | -13.1 pp (-14.8 to -11.4) | -0.0042 (-0.0075 to -0.0009) |
| Bootstrap clustered by team instead of match | -13.0 pp (-14.9 to -11.1) | -0.0041 (-0.0078 to -0.0003) |

### By league

| League | Matches | Corners in / out | Shot rate in − out | np-xG in − out |
|---|---|---|---|---|
| Premier League | 380 | 1,625 / 1,409 | -8.7 pp (-12.2 to -5.3) | +0.0053 (-0.0012 to 0.0122) |
| La Liga | 380 | 1,347 / 1,559 | -16.1 pp (-19.6 to -12.5) | -0.0062 (-0.0124 to 0.0003) |
| Serie A | 380 | 1,346 / 1,568 | -15.0 pp (-18.7 to -11.7) | -0.0068 (-0.0132 to -0.0006) |
| Ligue 1 | 377 | 1,773 / 1,259 | -12.8 pp (-16.4 to -9.3) | -0.0090 (-0.0150 to -0.0032) |

### Tag coverage

| League | Corners | In/out tagged | Straight | Untagged (ground) |
|---|---|---|---|---|
| Premier League | 4,107 | 74% | 10% | 16% |
| La Liga | 3,841 | 76% | 5% | 19% |
| Serie A | 3,939 | 74% | 4% | 22% |
| Ligue 1 | 3,588 | 85% | 3% | 12% |

The result applies to lofted corners; tagging of `Straight` varies by league.

## Limits

Teams choose their delivery, so this is observational. Comparing each team and each taker with itself, and adding score state and venue, does not change the answer, but none of that controls for who attacks the ball or how the opponent sets up to defend it. The dots show StatsBomb's pass end location, which for a cut-out or claimed ball is where it was stopped, so the six-yard-box share for inswingers (52% vs 16%) partly reflects keepers claiming them; for completed deliveries only it is 35% vs 7%. The data is from 2015/16, before the current wave of specialist set-piece coaching. In the figure the ball's curved flight is illustrative; every landing spot is real.

## Reproduce

```bash
# this project
git clone https://github.com/colinspel/colinspel && cd colinspel/corner-swing

# StatsBomb open data: only the match lists and the 1,517 event files used (~4 GB unpacked)
git clone --depth 1 --filter=blob:none --sparse https://github.com/statsbomb/open-data ../../open-data
cd ../../open-data && git sparse-checkout set --no-cone '/data/matches/*' && git sparse-checkout add $(cat ../colinspel/corner-swing/analysis/event_files.txt) && cd -

python3 analysis/extract.py ../../open-data/data analysis   # -> analysis/corners.json
python3 analysis/analyse.py analysis                        # -> analysis/results.json, dots.json

# figure (needs Node 20 and the MIT anatomy kit: https://github.com/wheresryan22/anatomy)
ANATOMY_KIT=/path/to/anatomy node figure/build.mjs && ANATOMY_KIT=/path/to/anatomy node figure/build.mjs --light
python3 figure/test_interact.py                             # Playwright interaction tests
```

Python 3 with numpy and scipy. Every number in the figure, readout and this README is read from `analysis/results.json`.

## Credits

<img src="media/statsbomb-logo.png" alt="StatsBomb" height="40">

Data: [StatsBomb open data](https://github.com/statsbomb/open-data), used under StatsBomb's open-data terms. Figure built with the [anatomy](https://github.com/wheresryan22/anatomy) isometric kit (MIT). Code in this folder: MIT, see [LICENSE](LICENSE).

Colin Spelman · [LinkedIn](https://www.linkedin.com/in/cspelman) · csatletico14@icloud.com
