[![Meridian 1.0. Play on Blunder Club or download the Apple Silicon edition.](docs/meridian.jpg)](https://blunderclub.devs.li/meridian)

# Meridian 1.0 · Blunder Club’s new #1 chess bot

**[Play now](https://blunderclub.devs.li/meridian)** · **[Download Meridian](https://github.com/ebherring2012/Meridian-Chess/releases/latest)** · [Replay the match](https://blunderclub.devs.li/releases/meridian-1/match) · [Check the scores](results/README.md)

Meridian is a [Stockfish fork](MERIDIAN.md) for Apple Silicon and WebAssembly. It debuted **first of 231 engines** on [Blunder Club](https://blunderclub.devs.li/#engines) on 1 January 2027. Its **3,826 provisional Club Elo** comes from 200 browser games against one opponent, Stockfish 19. The ranking applies to the club's [release-day list](results/club-ratings.json).

## Play

- **Online** · [Choose your color](https://blunderclub.devs.li/meridian) or watch Meridian play. The first game loads a 138 MB neural network. Search runs on your device.
- **Offline** · Extract [Meridian for desktop browsers](https://github.com/ebherring2012/Meridian-Chess/releases/download/v1.0.0/Meridian-1.0-Offline.zip) and open `Meridian.html`. Keep the files together. You can change sides, set thinking time and save a PGN.
- **Apple Silicon** · Extract the [Mac UCI engine](https://github.com/ebherring2012/Meridian-Chess/releases/download/v1.0.0/Meridian-1.0-Apple-Silicon.zip) and select `bin/meridian` in your chess app's **Add UCI engine** dialog. The network is embedded. The binary is ad hoc signed and has no Apple notarization. You can also build it locally.

## Against Stockfish 19

| Meridian edition | Time control | Won | Drew | Lost | Points | Score |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: |
| [Apple M4](https://blunderclub.devs.li/releases/meridian-1/games.zip) | 10 s + 0.1 s per move | 516 | 1,092 | 272 | 1,062 / 1,880 | **56.49%** |
| [Chrome](https://blunderclub.devs.li/releases/meridian-1/browser.pgn) | 125 ms per move | 49 | 121 | 30 | 109.5 / 200 | **54.75%** |

Each engine had one thread and 32 MiB of hash. Each opening was played in both colors. The native match gave a **95% paired interval of 55.51% to 57.47%**. Deliberately unbalanced positions made up 80% of the opening pairs and supplied 232 of the 244 points of margin. [Inspect the games, settings and verification script.](results/README.md)

### What changed

Meridian retains the search, clock management and evaluation network of [Stockfish development commit 69c51ed5](https://github.com/official-stockfish/Stockfish/commit/69c51ed57190ebea7076a33e1caa447cf8fcb9bf). The [native patch](docs/Meridian.patch) uses a NEON pairwise maximum to find active neural inputs, unrolls an accumulator loop and identifies the fork over UCI. The [browser port](web/meridian-web.patch) runs the same search in a single WebAssembly SIMD worker.

Meridian scored **49.82%** in a [separate 1,120-game test](results/parent.json) against the unmodified development parent. That result leaves the strength gain from the local optimizations uncertain.

## Build from source

```sh
git clone https://github.com/ebherring2012/Meridian-Chess.git
cd Meridian-Chess
bash build.sh
```

On Apple Silicon, install the Xcode Command Line Tools first. The script downloads the [pinned CC0 network](https://media.githubusercontent.com/media/official-stockfish/networks/26c8300a37af2bb59bc25d7e69b26e7aa7159295/nn-68c2eb0df1cd.nnue), verifies its SHA-256 digest, compiles with profile-guided optimization and checks a **2,753,049-node** benchmark. It prints the path to the executable. To build offline, put `nn-68c2eb0df1cd.nnue` in the repository root first.

For the web build, activate Emscripten 7.0.5 and run `bash build.sh web`. See [Browser builds](web/README.md) for the worker protocol and offline packaging. The Mac and browser editions agreed on the best move and reply in 1,000 fixed-node searches covering 30,018,453 nodes.

## Credits and license

Meridian is free software under the [GNU GPL version 3 or later](Copying.txt). Credit for the engine and its neural evaluation goes to the [Stockfish developers](AUTHORS). Blunder Club made the [Meridian modifications](MERIDIAN.md) on 1 January 2027. The [network and opening books](licenses) are CC0. The banner shows Blunder Club's board with [react-chessboard pieces](docs/react-chessboard-LICENSE.txt).

To compare the engine against its parent, apply the original patch with `git apply --include='src/**' /path/to/Meridian.patch` in a clean checkout of commit `69c51ed5`. This selects just the engine changes. The patch also archives a change log from the original experiment, whose paths refer to that local kit.
