'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('./config.js');

const ROOT = path.join(__dirname, '..');
const API_SETTINGS = 'https://script.google.com/home/usersettings';

// A binary carries these files inside it; a clone reads them from the repo.
const asset = (name) =>
  globalThis.HABITS_ASSETS?.[name] ?? fs.readFileSync(path.join(ROOT, name), 'utf8');

// Everything that is yours lives in your home folder, never in the repo.
function paths(env) {
  const home = env.HOME || env.USERPROFILE; // Windows has only the second.
  const config = path.join(home, '.config', 'habits');
  return {
    rc: env.HABITRC || path.join(home, '.habitrc'),
    state: path.join(config, 'state.json'),
    script: path.join(config, 'script'),
    login: path.join(home, '.clasprc.json'),
  };
}

function readState(at) {
  return fs.existsSync(at.state) ? JSON.parse(fs.readFileSync(at.state, 'utf8')) : {};
}

function writeState(at, state) {
  fs.mkdirSync(path.dirname(at.state), { recursive: true });
  // The web app URL lets anyone add entries, so only you may read it.
  fs.writeFileSync(at.state, `${JSON.stringify(state, null, 2)}\n`, { mode: 0o600 });
}

function readHabits(at) {
  if (!fs.existsSync(at.rc)) throw new Error(`No ${at.rc}. Run "habits init" first.`);
  return parse(fs.readFileSync(at.rc, 'utf8'));
}

/** Puts the script and your habits together, ready to send to Google. */
function build(at, habits) {
  fs.mkdirSync(at.script, { recursive: true });
  for (const file of ['Code.js', 'appsscript.json']) {
    fs.writeFileSync(path.join(at.script, file), asset(`apps-script/${file}`));
  }
  fs.writeFileSync(
    path.join(at.script, 'Habits.js'),
    [
      '// Made from .habitrc. Do not edit.',
      `const HABITS = ${JSON.stringify(habits, null, 2)};`,
      `const TIME_ZONE = ${JSON.stringify(Intl.DateTimeFormat().resolvedOptions().timeZone)};`,
      '',
    ].join('\n'),
  );
}

const webAppUrl = (id) => `https://script.google.com/macros/s/${id}/exec`;

/** Guided setup. Safe to run again if it stops part of the way. */
async function init({ env, run, ask, say }) {
  const at = paths(env);

  if (!fs.existsSync(at.rc)) {
    fs.writeFileSync(at.rc, asset('habitrc.example'), { flag: 'wx' });
    say(`Created ${at.rc} with two example habits.`);
    await ask('Edit it now if you like, then press Enter.');
  }
  const habits = readHabits(at);

  await ask(`Switch on the Apps Script API at ${API_SETTINGS}, then press Enter.`);
  if (!fs.existsSync(at.login)) run(['login'], at);

  fs.mkdirSync(at.script, { recursive: true });
  if (!fs.existsSync(path.join(at.script, '.clasp.json'))) {
    run(['create-script', '--type', 'sheets', '--title', 'Habits', '--rootDir', '.'], at);
  }
  // Built after create-script, which writes its own manifest over ours.
  build(at, habits);
  run(['push', '-f'], at);

  run(['open-script'], at);
  await ask(
    'In the editor, open Code.gs, pick "setup" in the menu beside Debug (it may show "doPost"),\n' +
      'press Run and approve access. Then press Enter.',
  );

  const state = readState(at);
  if (state.deploymentId) {
    run(['update-deployment', state.deploymentId], at);
  } else {
    const output = run(['create-deployment', '--description', 'Habits'], at, { capture: true });
    say(output.trim());
    let id = output.match(/AKfycb[\w-]+/)?.[0];
    if (!id) id = (await ask('Paste the deployment ID shown above: ')).trim();
    if (!id) throw new Error('No deployment ID. Run "habits init" again.');
    writeState(at, { ...state, deploymentId: id, url: webAppUrl(id) });
  }

  const { url } = readState(at);
  say(`\nDone. Keep this URL private, as anyone with it can add entries:\n${url}`);
  say(`\nTry it: habits log ${habits[0].id}${habits[0].default === undefined ? ' <value>' : ''}`);
  say('\niPhone shortcut: "Get Contents of URL" with that URL, method POST, and a form field');
  say(`"habit" set to one of: ${habits.map((habit) => habit.id).join(', ')}`);
  say('\nThe sheet uses this computer\'s time zone.');
}

/** Sends a changed .habitrc to Google, keeping the same URL. */
async function push({ env, run, say }) {
  const at = paths(env);
  const habits = readHabits(at);
  const { deploymentId } = readState(at);
  if (!deploymentId) throw new Error('Not set up on this computer. Run "habits init" first.');
  build(at, habits);
  run(['push', '-f'], at);
  run(['update-deployment', deploymentId], at);
  run(['open-script'], at);
  say('Pushed. Now open Code.gs in the editor, pick "setup" in the menu beside Debug and press Run.');
}

/** Points a second computer at a sheet that is already set up. */
async function connect({ env, say }, url) {
  if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(url || '')) {
    throw new Error('usage: habits connect <web app URL ending in /exec>');
  }
  const at = paths(env);
  writeState(at, { ...readState(at), url });
  say('Connected. You can now use "habits log".');
}

/** Opens the sheet in the browser. */
async function open({ env, say, browse }) {
  const file = path.join(paths(env).script, '.clasp.json');
  const id = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).parentId : undefined;
  if (!id) {
    throw new Error('Only the computer you ran "habits init" on knows where the sheet is.');
  }
  // parentId is a string, or a list in some clasp versions.
  const url = `https://docs.google.com/spreadsheets/d/${[id].flat()[0]}/edit`;
  say(url);
  browse(url);
}

async function log({ env, say, fetch }, id, value, date) {
  if (!id) throw new Error('usage: habits log <id> [value] [yyyy-mm-dd]');
  // Allow a date with no value.
  if (/^\d{4}-\d{2}-\d{2}$/.test(value || '')) [value, date] = ['', value];
  const url = env.HABITS_URL || readState(paths(env)).url;
  if (!url) throw new Error('No web app URL. Run "habits init" or "habits connect <url>".');

  const response = await fetch(url, {
    method: 'POST',
    body: new URLSearchParams({ habit: id, value: value || '', date: date || '' }),
  });
  const text = await response.text();
  if (text.startsWith('Not logged')) throw new Error(text);
  if (!response.ok || !text.startsWith('Logged')) {
    throw new Error(`Google did not confirm the entry (HTTP ${response.status}). Check the sheet.`);
  }
  say(text);
}

module.exports = { init, push, connect, log, open };
