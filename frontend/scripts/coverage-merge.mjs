// Merges the coverage of every test suite into one report.
//
//   node scripts/coverage-merge.mjs --out <dir> [--unit <coverage-final.json>]
//     [--e2e <dir of raw snapshots>] [--rust <cargo llvm-cov json>] [--threshold 10]
//
// Frontend: unit (Vitest) and E2E (Playwright) coverage are merged file by file,
// as Istanbul coverage maps. Rust: its line totals are added to the frontend totals
// for the global figure. Exits with 1 when the global line coverage is under the threshold.
import fs from 'node:fs';
import path from 'node:path';
import libCoverage from 'istanbul-lib-coverage';
import libReport from 'istanbul-lib-report';
import reports from 'istanbul-reports';

const args = parseArgs(process.argv.slice(2));
if (!args.out) {
  console.error('usage: coverage-merge.mjs --out <dir> [--unit file] [--e2e dir] [--rust file] [--threshold n]');
  process.exit(2);
}
const threshold = Number(args.threshold ?? 10);

// 1. Frontend: one merged coverage map from every input
const frontend = libCoverage.createCoverageMap({});
const sources = [];

if (args.unit) {
  frontend.merge(JSON.parse(fs.readFileSync(args.unit, 'utf8')));
  sources.push(`unit (${path.basename(args.unit)})`);
}
if (args.e2e) {
  const files = fs.readdirSync(args.e2e).filter((f) => f.endsWith('.json'));
  for (const file of files) {
    // Each E2E test wrote the list of its page snapshots
    for (const snapshot of JSON.parse(fs.readFileSync(path.join(args.e2e, file), 'utf8'))) {
      if (snapshot) frontend.merge(snapshot);
    }
  }
  sources.push(`e2e (${files.length} scenarios)`);
}
if (sources.length === 0) {
  console.error('no frontend coverage given (--unit and/or --e2e)');
  process.exit(2);
}

// 2. Rust: totals from cargo llvm-cov (--json --summary-only)
const rust = args.rust ? JSON.parse(fs.readFileSync(args.rust, 'utf8')).data[0].totals : null;

// 3. Reports
fs.mkdirSync(args.out, { recursive: true });
fs.writeFileSync(path.join(args.out, 'coverage-final.json'), JSON.stringify(frontend.toJSON()));
const context = libReport.createContext({ dir: args.out, coverageMap: frontend });
for (const name of ['html', 'lcov', 'json-summary']) reports.create(name).execute(context);

// 4. Totals
const front = frontend.getCoverageSummary();
const globalLines = rust
  ? ((front.lines.covered + rust.lines.covered) / (front.lines.total + rust.lines.count)) * 100
  : front.lines.pct;

const lines = ['## Couverture globale', '', `Sources : ${sources.join(', ')}${rust ? ', Rust' : ''}`, ''];
lines.push('| Source | lines | statements | functions | branches |', '| :--- | ---: | ---: | ---: | ---: |');
lines.push(
  `| Frontend (unit + E2E) | ${front.lines.pct}% | ${front.statements.pct}% | ${front.functions.pct}% | ${front.branches.pct}% |`
);
if (rust) {
  // cargo llvm-cov reports lines, functions and regions (no statements/branches)
  lines.push(`| Rust (src-tauri) | ${rust.lines.percent}% | – | ${rust.functions.percent}% | – |`);
}
lines.push('', `**Global (lignes) : ${globalLines.toFixed(2)}%** — seuil : ${threshold}%`);
if (globalLines < threshold) lines.push('', `> Sous le seuil de ${threshold}% : le job échoue.`);
const output = `${lines.join('\n')}\n`;
process.stdout.write(output);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, output);

if (globalLines < threshold) process.exit(1);

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 2) out[argv[i].replace(/^--/, '')] = argv[i + 1];
  return out;
}
