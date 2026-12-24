#!/bin/zsh
# Makes the game's models from the Python in this folder and puts them in public/models. Blender runs in the background.
#   models/make.sh hero <shed|stall|shop|store|factory|tower|mansion|spire|supercars> [draft] [lean]
#   models/make.sh upgrades [draft]
#   models/make.sh set <town|things|green|traffic> [draft] [only=a,b]     (three sizes, for copying)
#   models/make.sh windows                                                (after changing a hero's windows)
# After any of these, run the two fault checks (npm run faults, with the dev server up): see docs/claude/design-system.md, "Phase 34".
# A full hero bakes its light by day and by night (5 to 25 minutes); draft skips that. One at a time on a small machine.
cd "$(dirname "$0")/.."; B=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}; T=${TMPDIR:-/tmp}/stackly-models; mkdir -p $T
kind=$1; shift
run() { $B -b -P "$@" 2>&1 | grep -iE "error|SAVED|^==|Trace|line [0-9]" | grep -v INFO; }
case $kind in
  hero) n=$1; l=""; [[ " $* " == *" lean "* ]] && l="-lean"
    run models/heroes.py -- $T "$@"; node models/pack.mjs $T public/models $n$l | grep triangles
    # For Low: fewer corners, every colour's edge held. (The mansion's thin lamp posts need a gentler touch.)
    if [ "$n" = supercars ]; then node models/far.mjs supercars-far 0.28 0.03 supercars-lean
    elif [ -n "$l" ]; then if [ "$n" = mansion ]; then node models/far.mjs $n$l 0.55 0.0007 $n$l; else HOLD=1 node models/far.mjs $n$l 0.45 0.0025 $n$l; fi; fi
    [ -z "$l" ] && [ -f $T/$n.json ] && cp $T/$n.json $T/$n-day.webp $T/$n-night.webp public/models/ ;;
  upgrades) run models/heroes.py -- $T upgrades "$@"; node models/pack.mjs $T public/models upgrades | grep triangles
    # (The two brick and timber ones stay whole: thinned, their brick bends and their walls lose their light.)
    KEEP=f31,f32 node models/far.mjs upgrades 0.55 0.0012 upgrades; node models/far.mjs upgrades 0.35 0.01 ;;
  set) n=$1; shift; run models/$n.py -- $T "$@"; node models/pack.mjs $T public/models ${n}0 ${n}1 ${n}2 | grep triangles; cp $T/$n.json public/models/ ;;
  windows) run models/windows.py -- public/models/windows.json ;;
esac
[[ " $* " == *" draft "* ]] || echo "Now look for faults: npm run faults (needs npx vite on 5173)"
