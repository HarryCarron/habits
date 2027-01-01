#!/usr/bin/env node
'use strict';
const { execFileSync, spawn } = require('node:child_process');
const readline = require('node:readline/promises');
const commands = require('../lib/commands.js');

const USAGE = `usage:
  habits init                              set up a new sheet
  habits push                              send a changed ~/.habitrc
  habits log <id> [value] [yyyy-mm-dd]     log an entry
  habits open                              open the sheet in your browser
  habits connect <url>                     use an existing sheet from this computer`;

// Runs Google's clasp tool, fetching it on first use.
function run(args, at, { capture = false } = {}) {
  const output = execFileSync('npx', ['--yes', '@google/clasp@3', ...args], {
    cwd: require('node:fs').existsSync(at.script) ? at.script : process.cwd(),
    stdio: ['inherit', capture ? 'pipe' : 'inherit', 'inherit'],
    encoding: 'utf8',
  });
  return output || '';
}

// If no browser opens, the address has already been printed.
function browse(url) {
  const opener = process.platform === 'darwin' ? 'open' : 'xdg-open';
  spawn(opener, [url], { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}

async function ask(question) {
  const terminal = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    return await terminal.question(`\n${question} `);
  } finally {
    terminal.close();
  }
}

async function main() {
  const [name, ...args] = process.argv.slice(2);
  if (!Object.hasOwn(commands, name || '')) {
    console.log(USAGE);
    process.exitCode = name ? 1 : 0;
    return;
  }
  if (Number(process.versions.node.split('.')[0]) < 22) throw new Error('Node 22 or later is needed.');
  await commands[name]({ env: process.env, run, ask, say: console.log, fetch, browse }, ...args);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
