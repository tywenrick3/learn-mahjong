#!/bin/sh
# Rebuild the wildbg engine files in this folder.
# Usage: backgammon/engine/build.sh [WORK_FOLDER]     (needs git, curl and Rust)
# Everything is downloaded and compiled in WORK_FOLDER, a temporary one by default.
set -e
OUT="${OUT:-$(cd "$(dirname "$0")" && pwd)}"
CODE=d000b0e3c9b143640636882a657f27e67c89361f   # wildbg main, November 2026
NETS=8c42b06f2ff4868431fc0372b2787e612537317d   # wildbg nets branch: the stronger networks
WORK="${1:-$(mktemp -d)}"
mkdir -p "$WORK/wildbg"
cd "$WORK/wildbg"
[ -d .git ] || { git init -q; git remote add origin https://github.com/carsten-wenderdel/wildbg; }
git fetch -q --depth 1 origin "$CODE"; git checkout -qf "$CODE"
if [ -z "$DEMO_NETS" ]; then   # set DEMO_NETS=1 for the small demonstration networks
  git fetch -q --depth 1 origin "$NETS"; git checkout -q "$NETS" -- neural-nets
fi
rustup target add wasm32-unknown-unknown
# optimised for size: about 11 MB (4 MB compressed) instead of 24, at much the same speed
export CARGO_PROFILE_RELEASE_OPT_LEVEL=s CARGO_PROFILE_RELEASE_LTO=fat
export CARGO_PROFILE_RELEASE_CODEGEN_UNITS=1 CARGO_PROFILE_RELEASE_STRIP=true
RUSTFLAGS="-C target-feature=+simd128" cargo build -q --release -p wildbg-wasm --target wasm32-unknown-unknown
# the binding tool must match the library version exactly
V=$(cargo pkgid wasm-bindgen | sed 's/.*[@#:]//')
if [ ! -x "$WORK/bindgen-$V/bin/wasm-bindgen" ]; then
  cargo install -q wasm-bindgen-cli --version "$V" --locked --root "$WORK/bindgen-$V"
fi
"$WORK/bindgen-$V/bin/wasm-bindgen" --target web --no-typescript --remove-name-section --out-dir "$OUT" \
  target/wasm32-unknown-unknown/release/wildbg_wasm.wasm
cp LICENSE-MIT "$OUT/LICENSE-wildbg"
ls -l "$OUT"
