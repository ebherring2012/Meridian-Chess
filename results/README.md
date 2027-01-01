# The matches behind Meridian 1.0

[Replay the Mac match](https://blunderclub.devs.li/releases/meridian-1/match) · [Download the 1,880 Mac games](https://blunderclub.devs.li/releases/meridian-1/games.zip) · [Download the 200 browser games](https://blunderclub.devs.li/releases/meridian-1/browser.pgn)

Every row below gives Meridian's score. Each opening was played twice with colors reversed. Both engines used one thread, 32 MiB of hash, full strength and no pondering. The tests had different time controls and purposes, so we report them separately.

| Test | Opponent | Time control | W / D / L | Points | Score |
| :--- | :--- | :--- | ---: | ---: | ---: |
| [Club rating](browser-plan.json) | Stockfish 19 | 125 ms per move | 49 / 121 / 30 | 109.5 / 200 | **54.75%** |
| [Native validation](summary.json) | Stockfish 19 | 10 s + 0.1 s per move | 516 / 1,092 / 272 | 1,062 / 1,880 | **56.49%** |
| [Native development check](parent.json) | Stockfish 69c51ed5 | 2 s + 0.03 s per move | 230 / 656 / 234 | 558 / 1,120 | **49.82%** |

## What first place means

On 1 January 2027, Meridian ranked **first of 231 editions** on [Blunder Club](https://blunderclub.devs.li/#engines). The [release-day ratings](club-ratings.json) list Meridian as entry 1030350 with **3,826 provisional Club Elo**. The estimate uses the browser match alone, with one opponent rated 3,793 on the site's scale. It does not establish a world ranking or a win against every other entry.

The Chrome workers played 100 fresh pairs across four concurrent games. Of 200 games, 79 ended in checkmate, 67 by repetition, 11 by insufficient material, seven by stalemate and two by the fifty-move rule. The remaining 34 reached the 180-half-move cap and counted as draws. The [browser schedule](browser-plan.json) identifies each opening and the engine files used.

## What the native match measures

We fixed the [match plan](final.json) before play, including the binary digests, 940 [start positions](final.epd), clocks, stopping rule and analysis. Apple M4 hardware ran four games concurrently under Fastchess 1.8.3-alpha. Both engines had Syzygy through five pieces plus the same six additional material families listed in the plan. The runner used no tablebases for adjudication.

The lead was **244 points**. Deliberately unbalanced openings made up 80% of the pairs and contributed 232 points of that lead. The result applies to this mix and clock.

| Opening book | Pairs | Meridian | Stockfish 19 | Margin |
| :--- | ---: | ---: | ---: | ---: |
| UHO Lichess 4852 v1 | 564 | 656 | 472 | +184 |
| UHO 4060 v4 | 188 | 212 | 164 | +48 |
| 8moves v3 | 188 | 194 | 182 | +12 |

Fastchess adjudicated 786 decisive games and 595 draws. The win threshold used eight consecutive evaluations of at least 650 centipawns in magnitude, or mate scores, with the last mover evaluating its own side as losing. The draw threshold required 20 consecutive evaluations within 15 centipawns of equality after at least 40 completed full moves. A pawn move or capture reset the draw counter. The other 499 games ended under the rules of chess.

The [audit](audit.json) recorded no time forfeits, crashes, illegal moves or stalls. Meridian won 320 opening pairs, tied 542 and lost 78. Resampling the [complete pairs](pairs.csv) 50,000 times with seed 6830101 gave a **95% interval of 55.51% to 57.47%**. See the [independent recount and sensitivity checks](recount.json). The archived plan preserves the original experiment's relative paths and digests. The release provides the positions, games, scores and audit summaries. It omits raw process logs and tablebase files.

The unmodified development parent already included changes since Stockfish 19. Our separate 1,120-game comparison with that parent gave a paired interval of 48.53% to 51.16%. That leaves the playing-strength effect of Meridian's two native optimizations unresolved.

## Check both published records

From the repository root, use Python 3.9 or later. The default check needs only the standard library.

```sh
mkdir -p builds/games
curl -fL https://blunderclub.devs.li/releases/meridian-1/games.zip -o builds/games/Meridian-vs-Stockfish-19-Mac.zip
curl -fL https://blunderclub.devs.li/releases/meridian-1/browser.pgn -o builds/games/Meridian-vs-Stockfish-19-Browser.pgn
python3 results/verify.py builds/games
```

You can also pass a folder containing both original match downloads from [GitHub Releases](https://github.com/ebherring2012/Meridian-Chess/releases). The script verifies the hashes, expected starts, players, reversed colors, result markers, per-pair scores and native confidence interval. The optional replay checks the legality and count of all **256,087 half-moves**.

```sh
python3 -m venv builds/replay
builds/replay/bin/python -m pip install chess==1.11.2
builds/replay/bin/python results/verify.py builds/games --replay
```

The games reproduce the scoring analysis. Running a new match at a wall-clock time limit will give different searches and results.
