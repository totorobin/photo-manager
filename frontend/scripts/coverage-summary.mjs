// Writes a coverage table in the GitHub Actions job summary.
// Usage: node scripts/coverage-summary.mjs <coverage-json> <title>
// Accepts the Vitest `json-summary` format and the `cargo llvm-cov --json` format.
import fs from 'node:fs';

const [, , file, title = 'Coverage'] = process.argv;
if (!file) {
  console.error('usage: coverage-summary.mjs <coverage-json> [title]');
  process.exit(1);
}

const pct = (metric) => (metric ? `${metric.pct ?? metric.percent ?? 0}%` : '–');
const lines = [`## ${title}`, ''];
const data = JSON.parse(fs.readFileSync(file, 'utf8'));

if (Array.isArray(data.data)) {
  // cargo llvm-cov: { data: [{ totals: { lines: { percent }, ... }, files: [...] }] }
  const totals = data.data[0].totals;
  const metrics = ['lines', 'functions', 'regions'].filter((m) => totals[m]);
  lines.push(`| | ${metrics.join(' | ')} |`);
  lines.push(`| :--- | ${metrics.map(() => '---:').join(' | ')} |`);
  lines.push(`| Total | ${metrics.map((m) => pct(totals[m])).join(' | ')} |`);
  lines.push('', 'Détail par fichier : `cargo llvm-cov --html` en local.');
} else {
  // Vitest json-summary: { total: { lines: { pct }, ... }, "<file>": { ... } }
  const metrics = ['lines', 'statements', 'functions', 'branches'];
  lines.push(`| | ${metrics.join(' | ')} |`);
  lines.push(`| :--- | ${metrics.map(() => '---:').join(' | ')} |`);
  lines.push(`| Total | ${metrics.map((m) => pct(data.total[m])).join(' | ')} |`);

  const files = Object.entries(data)
    .filter(([name]) => name !== 'total')
    .map(([name, m]) => ({ name: name.replace(/^.*\/src\//, 'src/'), pct: m.lines.pct }))
    .sort((a, b) => a.pct - b.pct)
    .slice(0, 5);
  if (files.length) {
    lines.push('', '**Fichiers les moins couverts (lignes)**', '');
    lines.push('| Fichier | Lignes |', '| :--- | ---: |');
    for (const f of files) lines.push(`| \`${f.name}\` | ${f.pct}% |`);
  }
}

const output = `${lines.join('\n')}\n`;
if (process.env.GITHUB_STEP_SUMMARY) {
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, output);
} else {
  process.stdout.write(output);
}
