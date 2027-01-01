'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const commands = require('../lib/commands.js');

// A throwaway home folder, and a stand-in for clasp.
function fake() {
  const env = { HOME: fs.mkdtempSync(path.join(os.tmpdir(), 'habits-')) };
  const calls = [];
  const said = [];
  const run = (args, at) => {
    calls.push(args[0]);
    if (args[0] === 'create-script') fs.writeFileSync(path.join(at.script, '.clasp.json'), '{}');
    return args[0] === 'create-deployment' ? 'Deployed AKfycbTEST_123 @1\n' : '';
  };
  return { env, calls, said, run, ask: async () => '', say: (text) => said.push(text), fetch };
}

test('init sets everything up, and can be run again', async () => {
  const context = fake();
  await commands.init(context);
  assert.deepStrictEqual(context.calls, [
    'login', 'create-script', 'push', 'open-script', 'create-deployment',
  ]);
  const config = path.join(context.env.HOME, '.config', 'habits');
  assert.ok(fs.existsSync(path.join(context.env.HOME, '.habitrc')));
  assert.match(fs.readFileSync(path.join(config, 'script', 'Habits.js'), 'utf8'), /screen-time[\s\S]*const TIME_ZONE = "/);
  assert.match(fs.readFileSync(path.join(config, 'state.json'), 'utf8'), /AKfycbTEST_123\/exec/);

  fs.writeFileSync(path.join(context.env.HOME, '.clasprc.json'), '{}');
  context.calls.length = 0;
  await commands.init(context);
  assert.deepStrictEqual(context.calls, ['push', 'open-script', 'update-deployment']);
});

test('push needs init first', async () => {
  const context = fake();
  fs.writeFileSync(
    path.join(context.env.HOME, '.habitrc'),
    '[a]\nname=A\nunit=x\ngoal=less\ncombine=sum\nempty_days=zero\n',
  );
  await assert.rejects(commands.push(context), /habits init/);
  assert.deepStrictEqual(context.calls, []);
});

test('log follows the redirect Google sends, and reports refusals', async (t) => {
  let sent;
  const server = http.createServer((request, response) => {
    if (request.method === 'POST') {
      let body = '';
      request.on('data', (chunk) => (body += chunk));
      request.on('end', () => {
        sent = Object.fromEntries(new URLSearchParams(body));
        response.writeHead(302, { location: `/reply?habit=${sent.habit}` }).end();
      });
    } else {
      response.end(request.url.endsWith('nope') ? 'Not logged: unknown habit.' : 'Logged.');
    }
  });
  await new Promise((resolve) => server.listen(0, resolve));
  t.after(() => server.close());

  const context = fake();
  context.env.HABITS_URL = `http://localhost:${server.address().port}/exec`;
  await commands.log(context, 'snus', '2026-12-31');
  assert.deepStrictEqual(sent, { habit: 'snus', value: '', date: '2026-12-31' });
  assert.deepStrictEqual(context.said, ['Logged.']);
  await assert.rejects(commands.log(context, 'nope'), /unknown habit/);
});

test('open finds the sheet made by init', async () => {
  const context = fake();
  const opened = [];
  context.browse = (url) => opened.push(url);
  await assert.rejects(commands.open(context), /habits init/);

  const script = path.join(context.env.HOME, '.config', 'habits', 'script');
  fs.mkdirSync(script, { recursive: true });
  fs.writeFileSync(path.join(script, '.clasp.json'), '{"parentId":"SHEET_1"}');
  await commands.open(context);
  assert.deepStrictEqual(opened, ['https://docs.google.com/spreadsheets/d/SHEET_1/edit']);
});
