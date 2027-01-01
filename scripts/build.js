// Builds a single-file `habits` for each system, with Node and clasp inside.
//   npm run build               all of them, into dist/
//   npm run build linux-x64     just one
'use strict';
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const ALL = ['linux-x64', 'linux-arm64', 'darwin-x64', 'darwin-arm64', 'windows-x64'];
const targets = process.argv.length > 2 ? process.argv.slice(2) : ALL;
const sh = (command, args) => execFileSync(command, args, { cwd: ROOT, stdio: 'inherit' });

// Fetched only for building, so that a clone needs nothing extra.
sh('npm', ['install', '--no-save', '--no-package-lock', 'bun@1', '@google/clasp@3']);

const assets = Object.fromEntries(
  ['habitrc.example', 'apps-script/Code.js', 'apps-script/appsscript.json'].map((name) => [
    name,
    fs.readFileSync(path.join(ROOT, name), 'utf8'),
  ]),
);
const dist = path.join(ROOT, 'dist');
fs.mkdirSync(dist, { recursive: true });
const entry = path.join(dist, 'entry.js');
fs.writeFileSync(
  entry,
  [
    `globalThis.HABITS_ASSETS = ${JSON.stringify(assets)};`,
    "globalThis.HABITS_CLASP = () => import('@google/clasp');",
    "require('../bin/habits.js');",
    '',
  ].join('\n'),
);

for (const target of targets) {
  const outfile = path.join(dist, `habits-${target}`);
  sh('npx', ['bun', 'build', '--compile', `--target=bun-${target}`, entry, '--outfile', outfile]);
}
fs.rmSync(entry);
