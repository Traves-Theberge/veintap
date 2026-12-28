#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p target
blood build counter.root -o target/counter.wasm --emit cdylib --target wasm32-unknown-unknown --opt z
blood build shop.main -o target/shop
./target/shop
