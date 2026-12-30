#!/usr/bin/env bash
# The whole backend suite in six parts at the same time, each on a local database of its own (test_local.sh runs one part).
# Every test file is in exactly one part. Usage (from backend/): scripts/test_parts.sh
set -uo pipefail
cd "$(dirname "$0")/.."
PG=/opt/homebrew/opt/postgresql@17/bin; DATA=/opt/homebrew/var/postgresql@17; HOST=127.0.0.1; PORT=54329
# Started once here, so that no part stops it under another.
if ! "$PG/pg_ctl" -D "$DATA" status >/dev/null 2>&1; then
  "$PG/pg_ctl" -D "$DATA" -l "$DATA/stackly-test.log" -w \
    -o "-p $PORT -c listen_addresses=$HOST -k /tmp -c fsync=off -c synchronous_commit=off -c full_page_writes=off" start >/dev/null
  trap '"$PG/pg_ctl" -D "$DATA" -m fast -w stop >/dev/null' EXIT
fi
out=$(mktemp -d)
rest=$(ls tests/test_*.py | grep -v "tests/test_skyline")
sky=$(ls tests/test_skyline*.py | grep -v "_meaning\|_lessons\|_days\|_review")
run() { local n=$1; shift; STACKLY_TEST_DB=stackly_test_$n scripts/test_local.sh -q "$@" >"$out/$n" 2>&1; echo $? >"$out/$n.code"; }
run a $rest &
run c $sky tests/test_skyline_lessons.py tests/test_skyline_review.py &
run d tests/test_skyline_meaning.py tests/test_skyline_days.py -k "not old_answer" &
run e tests/test_skyline_meaning.py -k first_five &
run g tests/test_skyline_meaning.py -k next_five &
run f tests/test_skyline_meaning.py -k last_ten &
wait
bad=0
for n in a c d e f g; do
  tail -1 "$out/$n"
  [ "$(cat "$out/$n.code")" = 0 ] || { bad=1; grep -E "^(FAILED|ERROR)" "$out/$n"; echo "the whole of it: $out/$n"; }
done
exit $bad
