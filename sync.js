// Turns .habitrc into apps-script/Habits.js, which Google's script can read.
//   node sync.js          check .habitrc and write the file
//   node sync.js --push   then send the script to Google with clasp
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const REQUIRED = ['name', 'unit', 'goal', 'combine', 'empty_days'];
const KEYS = [...REQUIRED, 'default', 'target'];
const CHOICES = { goal: ['less', 'more'], combine: ['sum', 'last'], empty_days: ['zero', 'unknown'] };
const RESERVED = ['daily', 'dashboard'];

function parse(text) {
  const habits = [];
  let habit = null;
  text.split('\n').forEach((raw, index) => {
    const line = raw.trim();
    const fail = (message) => {
      throw new Error(`.habitrc line ${index + 1}: ${message}`);
    };
    if (!line || line.startsWith('#')) return;

    const section = line.match(/^\[(.*)\]$/);
    if (section) {
      const id = section[1];
      if (!/^[a-z0-9-]+$/.test(id)) fail(`"${id}" may only use a-z, 0-9 and hyphens`);
      if (RESERVED.includes(id)) fail(`"${id}" is reserved`);
      if (habits.some((other) => other.id === id)) fail(`"${id}" is listed twice`);
      habit = { id };
      habits.push(habit);
      return;
    }

    const pair = line.match(/^([a-z_]+)\s*=\s*(.*)$/);
    if (!pair) fail('expected [habit-id] or key = value');
    if (!habit) fail('this key is not inside a habit');
    const [, key, value] = pair;
    if (!KEYS.includes(key)) fail(`unknown key "${key}"`);
    if (key in habit) fail(`"${key}" is set twice`);
    if (!value) fail(`"${key}" has no value`);
    if (CHOICES[key] && !CHOICES[key].includes(value)) {
      fail(`"${key}" must be ${CHOICES[key].join(' or ')}`);
    }
    if (key === 'default' || key === 'target') {
      const number = Number(value);
      if (!Number.isFinite(number) || number < 0) fail(`"${key}" must be a number, zero or more`);
      habit[key] = number;
    } else {
      habit[key] = value;
    }
  });

  if (habits.length === 0) throw new Error('.habitrc lists no habits');
  habits.forEach((each) => {
    const missing = REQUIRED.filter((key) => !(key in each));
    if (missing.length) throw new Error(`.habitrc: [${each.id}] needs ${missing.join(', ')}`);
  });
  return habits;
}

function main() {
  const habits = parse(fs.readFileSync(path.join(__dirname, '.habitrc'), 'utf8'));
  fs.writeFileSync(
    path.join(__dirname, 'apps-script', 'Habits.js'),
    `// Made from .habitrc by sync.js. Do not edit.\nconst HABITS = ${JSON.stringify(habits, null, 2)};\n`,
  );
  console.log(`Synced ${habits.length} habits: ${habits.map((habit) => habit.id).join(', ')}`);
  if (process.argv.includes('--push')) {
    execFileSync('clasp', ['push', '-f'], { cwd: __dirname, stdio: 'inherit' });
  }
}

module.exports = { parse };

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
