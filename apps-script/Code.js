// HABITS comes from Habits.js, which the habits command makes from .habitrc.

/** Logs one entry. Fields: habit, and optionally value and date (yyyy-mm-dd). */
function doPost(e) {
  const fields = (e && e.parameter) || {};
  const habit = HABITS.find((each) => each.id === fields.habit);
  if (!habit) return reply_('Not logged: unknown habit "' + (fields.habit || '') + '".');

  const given = String(fields.value || '').trim();
  const value = given === '' ? habit.default : Number(given);
  if (value === undefined) return reply_('Not logged: ' + habit.name + ' needs a value.');
  if (!isFinite(value) || value < 0) return reply_('Not logged: "' + given + '" is not a number.');

  const book = SpreadsheetApp.getActiveSpreadsheet();
  const zone = book.getSpreadsheetTimeZone();
  const day = (date) => Utilities.formatDate(date, zone, 'yyyy-MM-dd');
  const now = new Date();

  let when = now;
  if (fields.date) {
    const valid = /^\d{4}-\d{2}-\d{2}$/.test(fields.date);
    when = valid ? Utilities.parseDate(fields.date + ' 12:00', zone, 'yyyy-MM-dd HH:mm') : null;
    if (!when || day(when) !== fields.date || fields.date > day(now)) {
      return reply_('Not logged: the date must be yyyy-mm-dd and not in the future.');
    }
  }

  const tab = getHabitTab_(book, habit);
  tab.appendRow([when, value]);
  // Without this, reading the tab back can miss the row just added.
  SpreadsheetApp.flush();

  const values = tab
    .getDataRange()
    .getValues()
    .filter((row) => row[0] instanceof Date && day(row[0]) === day(when))
    .map((row) => Number(row[1]));
  const total =
    habit.combine === 'last' ? values[values.length - 1] : values.reduce((a, b) => a + b, 0);
  const label = day(when) === day(now) ? 'Today' : day(when);

  return reply_(
    'Logged ' + habit.name + ': ' + value + ' ' + habit.unit + '. ' +
      label + ': ' + total + ' ' + habit.unit + '.',
  );
}

/** Builds the tabs from HABITS. Safe to run again: it never changes logged rows. */
function setup() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  // New sheets can start on US time. TIME_ZONE is the computer's, from Habits.js.
  if (typeof TIME_ZONE === 'string') book.setSpreadsheetTimeZone(TIME_ZONE);
  HABITS.forEach((habit) => getHabitTab_(book, habit));
  buildDaily_(book);
  buildDashboard_(book);
  drawCharts_(book);
}

/** Redraws the charts when a habit is ticked or unticked. */
function onEdit(e) {
  const range = e && e.range;
  if (!range || range.getSheet().getName() !== 'Dashboard') return;
  if (range.getColumn() !== 1 || range.getRow() < 2 || range.getRow() > HABITS.length + 1) return;
  drawCharts_(range.getSheet().getParent());
}

function reply_(text) {
  return ContentService.createTextOutput(text);
}

function getHabitTab_(book, habit) {
  const tab = book.getSheetByName(habit.id) || book.insertSheet(habit.id);
  if (tab.getLastRow() === 0) {
    tab.appendRow(['Timestamp', 'Value']);
    tab.getRange('A:A').setNumberFormat('yyyy-mm-dd hh:mm');
  }
  return tab;
}

function resetTab_(book, name, columns) {
  const tab = book.getSheetByName(name) || book.insertSheet(name);
  tab.getCharts().forEach((chart) => tab.removeChart(chart));
  tab.clear();
  const missing = columns - tab.getMaxColumns();
  if (missing > 0) tab.insertColumnsAfter(tab.getMaxColumns(), missing);
  tab.getRange(1, 1, tab.getMaxRows(), tab.getMaxColumns()).clearDataValidations();
  return tab;
}

function letter_(column) {
  let letters = '';
  for (let n = column; n > 0; n = Math.floor((n - 1) / 26)) {
    letters = String.fromCharCode(65 + ((n - 1) % 26)) + letters;
  }
  return letters;
}

/** One row per day and one column per habit. */
function buildDaily_(book) {
  const tab = resetTab_(book, 'Daily', HABITS.length + 1);
  tab.getRange(1, 1, 1, HABITS.length + 1)
    .setValues([['Date'].concat(HABITS.map((habit) => habit.name))]);

  const times = HABITS.map((habit) => "'" + habit.id + "'!A2:A").join(', ');
  tab.getRange('A2').setFormula(
    '=IF(COUNT(' + times + ')=0,, SEQUENCE(TODAY()-INT(MIN(' + times + '))+1, 1, INT(MIN(' + times + '))))',
  );

  HABITS.forEach((habit, index) => {
    const at = "'" + habit.id + "'!A2:A";
    const values = "'" + habit.id + "'!B2:B";
    const onDay = at + ', ">="&d, ' + at + ', "<"&d+1';
    const figure = habit.combine === 'last'
      ? 'INDEX(FILTER(' + values + ', ' + at + '>=d, ' + at + '<d+1), n)'
      : 'SUMIFS(' + values + ', ' + onDay + ')';
    const empty = habit.empty_days === 'zero' ? '0' : '';
    tab.getRange(2, index + 2).setFormula(
      '=MAP(A2:A, LAMBDA(d, IF(OR(d="", COUNT(' + at + ')=0),, IF(d<INT(MIN(' + at + ')),, ' +
        'LET(n, COUNTIFS(' + onDay + '), IF(n=0, ' + empty + ', ' + figure + '))))))',
    );
  });
  tab.getRange('A:A').setNumberFormat('yyyy-mm-dd');
}

/** The habit picker, with a summary of each habit. */
function buildDashboard_(book) {
  // Remember what was ticked, by name, so that running setup again keeps it.
  const old = book.getSheetByName('Dashboard');
  const ticks = {};
  if (old && old.getLastRow() > 1) {
    old.getRange(2, 1, old.getLastRow() - 1, 2).getValues()
      .forEach((row) => (ticks[row[1]] = row[0]));
  }

  const tab = resetTab_(book, 'Dashboard', Math.max(10 + HABITS.length, 15));
  tab.getRange('A1:G1').setValues([[
    'Show', 'Habit', 'Unit', 'Target', 'First week average', 'Last 7 days average', '% of first week',
  ]]);

  HABITS.forEach((habit, index) => {
    const row = index + 2;
    const column = letter_(index + 2);
    const values = 'Daily!' + column + '2:' + column;
    const at = "'" + habit.id + "'!A2:A";
    const start = 'INT(MIN(' + at + '))';
    tab.getRange(row, 1).insertCheckboxes().setValue(habit.name in ticks ? ticks[habit.name] === true : true);
    tab.getRange(row, 2, 1, 3)
      .setValues([[habit.name, habit.unit, habit.target === undefined ? '' : habit.target]]);
    tab.getRange(row, 5, 1, 3).setFormulas([[
      // Blank until the first week is over.
      '=IF(COUNT(' + at + ')=0,, IF(TODAY()<' + start + '+7,, IFERROR(AVERAGE(FILTER(' + values +
        ', Daily!A2:A>=' + start + ', Daily!A2:A<' + start + '+7)))))',
      '=IFERROR(AVERAGE(FILTER(' + values + ', Daily!A2:A>TODAY()-7, Daily!A2:A<=TODAY())))',
      '=IFERROR(F' + row + '/E' + row + ')',
    ]]);
  });
  tab.getRange('E:F').setNumberFormat('0.0');
  tab.getRange('G:G').setNumberFormat('0%');
}

/** A 7-day average of a habit's Daily column, optionally as % of its first week. */
function averageFormula_(index, asPercent) {
  const column = letter_(index + 2);
  const values = 'Daily!' + column + '2:' + column;
  const at = "'" + HABITS[index].id + "'!A2:A";
  const average = 'IFERROR(AVERAGE(FILTER(' + values + ', Daily!A2:A>d-7, Daily!A2:A<=d))' +
    (asPercent ? '/$E$' + (index + 2) + '*100' : '') + ')';
  return '=MAP(J2:J, LAMBDA(d, IF(OR(d="", COUNT(' + at + ')=0),, IF(d<INT(MIN(' + at + '))+6,, ' +
    average + '))))';
}

/** Writes the chart data from column J, then draws the charts for ticked habits. */
function drawCharts_(book) {
  const tab = book.getSheetByName('Dashboard');
  tab.getCharts().forEach((chart) => tab.removeChart(chart));
  tab.getRange(1, 10, tab.getMaxRows(), tab.getMaxColumns() - 9).clearContent();

  const ticks = tab.getRange(2, 1, HABITS.length, 1).getValues();
  const shown = HABITS.map((habit, index) => index).filter((index) => ticks[index][0] === true);
  if (shown.length === 0) return;

  tab.getRange('J1').setValue('Date');
  tab.getRange('J2').setFormula('=ARRAYFORMULA(IF(Daily!A2:A="",, Daily!A2:A))');
  tab.getRange('J:J').setNumberFormat('yyyy-mm-dd');
  const top = HABITS.length + 3;

  if (shown.length > 1) {
    shown.forEach((index, position) => {
      tab.getRange(1, 11 + position).setValue(HABITS[index].name);
      tab.getRange(2, 11 + position).setFormula(averageFormula_(index, true));
    });
    addChart_(tab, '7-day average, % of first week', Charts.ChartType.LINE,
      1 + shown.length, top, {});
    return;
  }

  const index = shown[0];
  const habit = HABITS[index];
  const column = letter_(index + 2);
  const hasTarget = habit.target !== undefined;
  tab.getRange(1, 11, 1, 2).setValues([[habit.unit, '7-day average']]);
  tab.getRange('K2').setFormula('=ARRAYFORMULA(IF(J2:J="",, Daily!' + column + '2:' + column + '))');
  tab.getRange('L2').setFormula(averageFormula_(index, false));
  if (hasTarget) {
    tab.getRange('M1').setValue('Target');
    tab.getRange('M2').setFormula('=ARRAYFORMULA(IF(J2:J="",, ' + habit.target + '))');
  }
  addChart_(tab, habit.name + ' per day (' + habit.unit + ')', Charts.ChartType.COMBO,
    hasTarget ? 4 : 3, top,
    { series: { 0: { type: 'bars' }, 1: { type: 'line' }, 2: { type: 'line' } } });

  // Time of day means nothing for a habit entered once as a day's total.
  if (habit.combine !== 'sum') return;
  tab.getRange('N1').setFormula(
    "=QUERY('" + habit.id + "'!A:B, \"select hour(A), count(A) where A is not null " +
      "group by hour(A) label hour(A) 'Hour', count(A) 'Entries'\", 1)",
  );
  const hours = tab.newChart().setChartType(Charts.ChartType.COLUMN).setNumHeaders(1)
    .addRange(tab.getRange('N:O')).setPosition(top + 20, 1, 0, 0)
    .setOption('title', habit.name + ' by hour of day');
  tab.insertChart(hours.build());
}

function addChart_(tab, title, type, columns, row, options) {
  let chart = tab.newChart().setChartType(type).setNumHeaders(1).setPosition(row, 1, 0, 0);
  for (let column = 10; column < 10 + columns; column++) {
    chart = chart.addRange(tab.getRange(1, column, tab.getMaxRows(), 1));
  }
  chart.setOption('title', title);
  Object.keys(options).forEach((key) => chart.setOption(key, options[key]));
  tab.insertChart(chart.build());
}
