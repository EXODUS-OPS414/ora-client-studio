#!/usr/bin/env bash
# Resume the suite from a given phase on the projects already in .out/codes.json: ./resume.sh p6-client-creative
set -euo pipefail
cd "$(dirname "$0")"
all=(p0-intake p1-admin-review p2-hold p3-quote p4-client-quote p5-studio-creative p6-client-creative p7-studio-comms p8-client-book p9-production p10-edges B1 FAILED p11-resend p12-client-b p13-artwork-followup)
go=0
for p in "${all[@]}"; do
  [ "$p" = "$1" ] && go=1; [ $go = 1 ] || continue
  echo "== $p"
  case $p in B1) node p1-admin-review.cjs b ;; FAILED) python3 make-failed-delivery.py ;; *) node "$p.cjs" a ;; esac
done
node -e 'const r=require("./.out/results.json");const f=r.filter(x=>!x.ok);console.log(`\n${r.length-f.length}/${r.length} passed`);f.forEach(x=>console.log("FAIL",x.phase,"·",x.name,"—",x.detail));process.exit(f.length?1:0)'
