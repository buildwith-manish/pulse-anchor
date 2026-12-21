#!/usr/bin/env bash
# Run a command; if it fails, put the end of its output into an error annotation (job logs cannot always be downloaded).
log=$(mktemp)
"$@" 2>&1 | tee "$log"
code=${PIPESTATUS[0]}
if [ "$code" != 0 ]; then
  msg=$( { grep -iE 'fail|error|✗|assert|mismatch' "$log" | head -15; tail -n 12 "$log"; } | cut -c1-220 | head -c 3500 | sed 's/%/%25/g' | awk '{printf "%s%%0A", $0}')
  echo "::error title=${*: -1}::$msg"
fi
rm -f "$log"
exit "$code"
