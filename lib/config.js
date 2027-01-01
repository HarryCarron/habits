// Reads and checks .habitrc.
'use strict';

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

  if (habits.length === 0) throw new Error('the rc file lists no habits');
  habits.forEach((each) => {
    const missing = REQUIRED.filter((key) => !(key in each));
    if (missing.length) throw new Error(`.habitrc: [${each.id}] needs ${missing.join(', ')}`);
  });
  return habits;
}

module.exports = { parse };
