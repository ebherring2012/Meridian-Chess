#!/bin/bash
# 1 January 2027, Meridian 1.0 under GPL-3.0-or-later.
set -euo pipefail
cd "$(dirname "$0")"
export LC_ALL=C GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null GIT_TERMINAL_PROMPT=0

target="${1:-native}"
case "$target" in
  native|web) ;;
  *) echo "Usage: bash build.sh [native|web]" >&2; exit 2 ;;
esac
mkdir -p builds
work="$(mktemp -d "$PWD/builds/$target-XXXXXXXX")"
export TMPDIR="$work/tmp" CLANG_MODULE_CACHE_PATH="$work/cache" GIT_CEILING_DIRECTORIES="$work"
mkdir -p "$TMPDIR" "$work/tree"
cp -Rp src scripts "$work/tree/"
src="$work/tree/src"
if [ "$target" = web ]; then
    cp -Rp web "$work/tree/"
    (cd "$work/tree" && git apply --whitespace=nowarn web/meridian-web.patch)
    bash "$work/tree/web/compile.sh"
    echo "WebAssembly engine and worker at $work/tree/web"
    exit 0
fi
if [ "$(uname -sm)" = 'Darwin arm64' ]; then
    arch=apple-silicon
    compiler=clang
else
    arch=native
    compiler=gcc
    if [ "$(uname -s)" = Darwin ]; then compiler=clang; fi
fi
if command -v shasum >/dev/null 2>&1; then
    hash() { shasum -a 256 "$1" | cut -d' ' -f1; }
else
    hash() { sha256sum "$1" | cut -d' ' -f1; }
fi
net="$src/nn-68c2eb0df1cd.nnue"
if [ -f nn-68c2eb0df1cd.nnue ]; then
    cp nn-68c2eb0df1cd.nnue "$net"
elif [ -f bin/meridian ]; then
    test "$(hash bin/meridian)" = "d8b52a134161a99a2efaba958e87d0eaa04c38e8ba62ced0079bd199f6bc7fc0"
    ./bin/meridian export_net "$net"
else
    curl --proto '=https' --fail --location --retry 2 --output "$net" 'https://media.githubusercontent.com/media/official-stockfish/networks/26c8300a37af2bb59bc25d7e69b26e7aa7159295/nn-68c2eb0df1cd.nnue'
fi
if [ "$(hash "$net")" != 68c2eb0df1cdb6bf15a51d3515c914965d0f4428402c6ff76e4914843eb629c8 ]; then
    echo 'Unexpected network SHA-256. Check the file before compiling.' >&2
    exit 1
fi
make -C "$src" -j3 profile-build ARCH="${ARCH:-$arch}" COMP="${COMP:-$compiler}" GIT_DATE=20261231 GIT_SHA=69c51ed5 GIT_DIFFINDEX=1
cp "$src/stockfish" "$work/meridian"
"$work/meridian" bench > "$work/bench.log" 2>&1
tail -5 "$work/bench.log"
grep -Eq '^Nodes searched +: 2753049$' "$work/bench.log"
echo "Bench OK. UCI engine at $work/meridian"
