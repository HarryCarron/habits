'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { parse } = require('../lib/config.js');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const habits = parse(read('habitrc.example'));

// Runs the script against stand-ins for the Google services, in UTC.
function load() {
  const tabs = {};
  const newTab = () => {
    const rows = [];
    return {
      rows,
      appendRow: (row) => rows.push(row),
      getLastRow: () => rows.length,
      getDataRange: () => ({ getValues: () => rows }),
      getRange: () => ({ setNumberFormat() {} }),
    };
  };
  const context = {
    SpreadsheetApp: {
      flush() {},
      getActiveSpreadsheet: () => ({
        getSpreadsheetTimeZone: () => 'UTC',
        getSheetByName: (name) => tabs[name],
        insertSheet: (name) => (tabs[name] = newTab()),
      }),
    },
    Utilities: {
      formatDate: (date) => date.toISOString().slice(0, 10),
    },
    ContentService: { createTextOutput: (text) => text },
  };
  vm.createContext(context);
  vm.runInContext(`const HABITS = ${JSON.stringify(habits)};\n${read('apps-script/Code.js')}`, context);
  // Made inside the sandbox, so that `instanceof Date` works there.
  context.Utilities.parseDate = vm.runInContext(
    "(text) => new Date(text.replace(' ', 'T') + ':00Z')",
    context,
  );
  return { post: (parameter) => context.doPost({ parameter }), tabs };
}

test('reads the example habits', () => {
  assert.deepStrictEqual(habits.map((habit) => habit.id), ['snus', 'screen-time']);
  assert.strictEqual(habits[0].default, 6);
});

test('rejects mistakes in .habitrc', () => {
  const good = '[a]\nname=A\nunit=x\ngoal=less\ncombine=sum\nempty_days=zero\n';
  assert.throws(() => parse(good + good), /listed twice/);
  assert.throws(() => parse(good.replace('[a]', '[daily]')), /reserved/);
  assert.throws(() => parse(good.replace('less', 'fewer')), /less or more/);
  assert.throws(() => parse(good.replace('unit=x\n', '')), /needs unit/);
  assert.throws(() => parse(good + 'target=-1\n'), /zero or more/);
  assert.throws(() => parse(good + 'colour=red\n'), /unknown key/);
});

test('sum habits add up, each in its own tab', () => {
  const { post, tabs } = load();
  assert.strictEqual(post({ habit: 'snus' }), 'Logged Snus: 6 mg. Today: 6 mg.');
  assert.strictEqual(post({ habit: 'snus', value: '4' }), 'Logged Snus: 4 mg. Today: 10 mg.');
  assert.strictEqual(tabs.snus.rows.length, 3);
  assert.strictEqual(tabs['screen-time'], undefined);
});

test('last habits keep the newest figure, and past days can be filled in', () => {
  const { post } = load();
  post({ habit: 'screen-time', value: '200', date: '2020-01-02' });
  assert.strictEqual(
    post({ habit: 'screen-time', value: '180', date: '2020-01-02' }),
    'Logged Screen time: 180 minutes. 2020-01-02: 180 minutes.',
  );
});

test('refuses bad entries without writing', () => {
  const { post, tabs } = load();
  for (const fields of [
    { habit: 'nope' },
    { habit: 'screen-time' },
    { habit: 'snus', value: '-1' },
    { habit: 'snus', value: 'lots' },
    { habit: 'snus', date: '2999-01-01' },
    { habit: 'snus', date: 'yesterday' },
  ]) {
    assert.match(post(fields), /^Not logged/);
  }
  assert.deepStrictEqual(Object.keys(tabs), []);
});
