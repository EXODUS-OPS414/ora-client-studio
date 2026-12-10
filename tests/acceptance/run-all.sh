#!/usr/bin/env bash
# Operational acceptance suite: admin + two unrelated customers, desktop and phone, against the
# isolated Base44 branch preview with TEST data. Creates two fresh inquiries each run.
set -euo pipefail
cd "$(dirname "$0")"
rm -f .out/results.json
for p in p0-intake p1-admin-review p2-hold p3-quote p4-client-quote p5-studio-creative p6-client-creative p7-studio-comms p8-client-book p9-production p10-edges; do
  echo "== $p"; node "$p.cjs" a
done
node p1-admin-review.cjs b
python3 make-failed-delivery.py
node p11-resend.cjs
node p12-client-b.cjs
node p13-artwork-followup.cjs
node p14-security.cjs
node p15-client-phone.cjs
node p16-studio-finance.cjs
node -e 'const r=require("./.out/results.json");const f=r.filter(x=>!x.ok);console.log(`\n${r.length-f.length}/${r.length} passed`);f.forEach(x=>console.log("FAIL",x.phase,"·",x.name,"—",x.detail));process.exit(f.length?1:0)'
