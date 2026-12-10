// Turns .out/results.json into a Markdown results table (one row per check, grouped by phase).
const fs = require("fs"); const path = require("path");
const r = JSON.parse(fs.readFileSync(path.join(__dirname, ".out", "results.json"), "utf8"));
const esc = (s) => String(s).replace(/\|/g, "\\|").replace(/\s+/g, " ").replace(/info\+client-([ab])@\S+/g, "client-$1 address").slice(0, 140);
const phases = [...new Set(r.map((x) => x.phase))].sort((a, b) => parseInt(a) - parseInt(b));
let out = `| Phase | Check | Result | Evidence |\n|---|---|---|---|\n`;
for (const p of phases) for (const x of r.filter((y) => y.phase === p)) out += `| ${p} | ${esc(x.name)} | ${x.ok ? "Pass" : "**Fail**"} | ${esc(x.detail)} |\n`;
const pass = r.filter((x) => x.ok).length;
process.stdout.write(`**${pass} of ${r.length} checks passed** (run finished ${r.map((x) => x.at).sort().pop()}).\n\n` + out);
