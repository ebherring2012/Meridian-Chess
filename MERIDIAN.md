# Changes in Meridian 1.0

Blunder Club released Meridian on 1 January 2027. It is a fork of [Stockfish at 69c51ed5](https://github.com/official-stockfish/Stockfish/commit/69c51ed57190ebea7076a33e1caa447cf8fcb9bf), distributed under [GPL version 3 or later](Copying.txt). Credit for the chess engine, search and neural evaluation belongs to the [Stockfish developers](AUTHORS). The [upstream history](https://github.com/official-stockfish/Stockfish) records the work behind this version.

## Native engine

The [native patch](docs/Meridian.patch) contains the complete difference between the upstream engine source and this version.

- On ARM NEON, a pairwise maximum identifies groups of active inputs to the neural evaluation.
- Clang unrolls the outer accumulator tile loop so each tile has a compile-time offset.
- The UCI name and author string identify the fork. The search, time management and network are unchanged.

## Browser port

The [browser patch](web/meridian-web.patch) applies on top of the native code. It runs a single synchronous search in a dedicated Web Worker, loads the same network through the Emscripten file system, exports two UCI entry points and adapts input detection to WebAssembly SIMD. The worker supports bounded searches. Cancel one by terminating the worker.

The [network](https://github.com/official-stockfish/networks/tree/26c8300a37af2bb59bc25d7e69b26e7aa7159295) and the [opening books](https://github.com/official-stockfish/books) are available under CC0. The repository includes [third-party notices](licenses) for the network, books and browser runtime. The [Blunder Club client source](https://blunderclub.devs.li/club-client.zip) contains the website integration.
