#!/bin/zsh
# Makes the game's models from the Python in this folder and puts them in public/models. Blender runs in the background.
#   models/make.sh hero <shed|stall|shop|store|factory|tower|mansion|spire|supercars> [draft] [lean] [style=blossom]
#                                                          (style: that place's own version, into public/models/<style>/)
#   models/make.sh upgrades [draft] [style=moon]
#   models/make.sh set <town|things|green|traffic> [draft] [only=a,b]     (three sizes, for copying)
#   models/make.sh place <harbour|snow|...> [draft] [only=a,b]            (a day's place, phase 36: models/<name>.py)
#   models/make.sh placefolk <harbour|snow|...> [draft]                   (three people of that place's own)
#   models/make.sh far <snow>                                      (what stands on its horizon: models/peaks.py)
#   models/make.sh isles [draft]                                   (the small islands behind Home's block)
#   models/make.sh windows                                                (after changing a hero's windows; add style=blossom for a place's own)
# After any of these, run the two fault checks (npm run faults, with the dev server up): see docs/claude/design-system.md, "Phase 34".
# A full hero bakes its light by day and by night (5 to 25 minutes); draft skips that. One at a time on a small machine.
cd "$(dirname "$0")/.."; B=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}; T=${TMPDIR:-/tmp}/stackly-models; mkdir -p $T
kind=$1; shift
run() { $B -b -P "$@" 2>&1 | grep -iE "error|SAVED|^==|Trace|line [0-9]" | grep -v INFO; }
case $kind in
  hero) n=$1; l=""; w=""; for q in "$@"; do [[ $q == style=* ]] && w=${q#style=}; done
    [ -n "$w" ] && { T=$T/$w; mkdir -p $T public/models/$w; }; d=public/models${w:+/$w}
    [[ " $* " == *" lean "* ]] && l="-lean"
    run models/heroes.py -- $T "$@"; node models/pack.mjs $T $d $n$l | grep triangles
    # For Low: fewer corners, every colour's edge held. (The mansion's thin lamp posts need a gentler touch.)
    if [ "$n$w" = supercars ]; then node models/far.mjs supercars-far 0.28 0.03 supercars-lean
    elif [ "$n" = supercars ]; then node models/far.mjs $w/supercars 0.4 0.01 $w/supercars-lean
    elif [ -n "$l" ]; then if [ "$n" = mansion ]; then node models/far.mjs ${w:+$w/}$n$l 0.55 0.0007 ${w:+$w/}$n$l; else HOLD=1 node models/far.mjs ${w:+$w/}$n$l 0.45 0.0025 ${w:+$w/}$n$l; fi; fi
    [ -z "$l" ] && [ -f $T/$n.json ] && cp $T/$n.json $T/$n-day.webp $T/$n-night.webp $d/ ;;
  upgrades) w=""; for q in "$@"; do [[ $q == style=* ]] && w=${q#style=}; done
    [ -n "$w" ] && { T=$T/$w; mkdir -p $T public/models/$w; }; p=${w:+$w/}
    run models/heroes.py -- $T upgrades "$@"; node models/pack.mjs $T public/models/$w upgrades | grep triangles
    # (The two brick and timber ones stay whole: thinned, their brick bends and their walls lose their light.)
    KEEP=f31,f32 node models/far.mjs ${p}upgrades 0.55 0.0012 ${p}upgrades; node models/far.mjs ${p}upgrades 0.35 0.01 ;;
  set) n=$1; shift; run models/$n.py -- $T "$@"; node models/pack.mjs $T public/models ${n}0 ${n}1 ${n}2 | grep triangles; cp $T/$n.json public/models/ ;;
  place|placefolk) n=$1; shift; mkdir -p public/models/places; touch $T/started
    if [ $kind = place ]; then f=$n; run models/$n.py -- $T "$@"; else f=$n-folk; run models/place_folk.py -- $T $n "$@"; fi
    [ $T/$f.json -nt $T/started ] || { echo "Blender didn't finish: nothing was packed."; exit 1; }
    node models/pack.mjs $T public/models/places ${f}0 ${f}1 ${f}2 | grep triangles; cp $T/$f.json public/models/places/ ;;
  far) n=$1; run models/peaks.py -- $T $n; node models/pack.mjs $T public/models/places ${n}-far1 ${n}-far2 | grep triangles; cp $T/$n-far.json public/models/places/ ;;
  isles) run models/isles.py -- $T "$@"; node models/pack.mjs $T public/models isles | grep triangles ;;
  windows) w=${1#style=}; run models/windows.py -- public/models/${w:+$w/}windows.json $1 ;;
esac
[[ " $* " == *" draft "* ]] || echo "Now look for faults: npm run faults (needs npx vite on 5173)"
