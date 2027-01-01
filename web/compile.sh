#!/bin/bash
# Meridian 1.0 Web, 1 January 2027. GPL-3.0-or-later. Build with Emscripten 7.0.5.
set -euo pipefail
cd "$(dirname "$0")/../src"
mkdir -p ../web
flags=(-O3 -std=c++17 -flto -fno-exceptions -DNDEBUG -DUSE_POPCNT -DNO_PREFETCH
       -msimd128 -msse4.1 -DUSE_SSE2 -DUSE_SSSE3 -DUSE_SSE41 -DNNUE_EMBEDDING_OFF
       -DUSE_SLOPPY_ATOMICS -DIS_64BIT -DGIT_DATE=20261231 -DGIT_DIFFINDEX -DGIT_SHA=69c51ed5
       -fconstexpr-steps=500000000 -Wno-unused-command-line-argument)
src=(attacks.cpp benchmark.cpp bitboard.cpp evaluate.cpp main.cpp misc.cpp
     movegen.cpp movepick.cpp position.cpp search.cpp thread.cpp timeman.cpp
     tt.cpp uci.cpp ucioption.cpp tune.cpp syzygy/tbprobe.cpp nnue/nnue_accumulator.cpp
     nnue/nnue_misc.cpp nnue/network.cpp nnue/features/k32h3.cpp
     nnue/features/full_threats.cpp nnue/features/pp_3wide.cpp engine.cpp score.cpp memory.cpp)
export EMCC_CORES=4
em++ "${flags[@]}" "${src[@]}" -o ../web/meridian.js --no-entry \
  -sMODULARIZE=1 -sEXPORT_NAME=MeridianWasm -sENVIRONMENT=worker,node -sDYNAMIC_EXECUTION=0 \
  -sALLOW_MEMORY_GROWTH=1 -sINITIAL_MEMORY=64MB -sMAXIMUM_MEMORY=640MB -sSTACK_SIZE=5MB \
  -sFILESYSTEM=1 -sEXPORTED_RUNTIME_METHODS=FS,ccall -sEXPORTED_FUNCTIONS=_meridian_init,_meridian_uci
